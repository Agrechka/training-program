-- Exercise library: one entry per person per exercise, with a description and an image.
-- Identity of an exercise = movement_key + type + grip. It is kept when an entry is copied from
-- someone else, so everyone doing the same exercise can be compared (public profiles only, via RLS).

create table public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  movement_key text not null check (movement_key ~ '^[a-z0-9-]+$'),
  type text not null check (type in ('TIMED', 'REPS', 'HANG', 'SESSION')),
  discipline text check (discipline in ('bouldering', 'rope')),
  grip text check (grip in ('half_crimp', 'open_hand', 'full_crimp', 'pinch', 'other')),
  description text check (length(description) <= 2000),
  -- Object in the private 'exercise-images' bucket, always in the owner's own folder.
  image_path text check (image_path like user_id::text || '/%'),
  -- Look: one of the app's icons (app/src/lib/icons.ts) on one of four colours. Null: chosen by type.
  icon text check (icon ~ '^[a-z0-9-]{1,40}$'),
  color text check (color in ('red', 'blue', 'yellow', 'green')),
  -- What it trains. Optional, several allowed.
  focus text[] not null default '{}' check (focus <@ array['strength', 'power', 'power_endurance', 'endurance',
    'fingers', 'pull', 'push', 'core', 'legs', 'mobility', 'cardio', 'general']),
  created_at timestamptz not null default now(),
  check ((type = 'SESSION') = (discipline is not null)),
  check (grip is null or type = 'HANG'),
  unique nulls not distinct (user_id, movement_key, type, grip)
);
create index exercise_library_movement on public.exercise_library (movement_key, type, grip);

alter table public.exercise_library enable row level security;
create policy exercise_library_read on public.exercise_library for select to authenticated
  using (public.can_view(user_id));
create policy exercise_library_write on public.exercise_library for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.exercise_library to authenticated;
revoke all on public.exercise_library from anon;

-- ---------------------------------------------------------------- link from blocks
alter table public.exercises add column library_id uuid
  references public.exercise_library (id) on delete set null;
create index exercises_library on public.exercises (library_id);

-- Every block exercise finds (or creates) its owner's library entry.
create function public.exercises_link_library() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid := public.program_owner(new.program_id);
begin
  insert into public.exercise_library (user_id, name, movement_key, type, discipline, grip)
  values (owner, coalesce(nullif(left(trim(new.name), 200), ''), new.movement_key),
          new.movement_key, new.type, new.discipline, new.grip)
  on conflict do nothing;
  select id into new.library_id from public.exercise_library
   where user_id = owner and movement_key = new.movement_key and type = new.type
     and grip is not distinct from new.grip;
  return new;
end $$;
-- Not on library_id: deleting an entry sets it to null and must not recreate the entry.
create trigger exercises_link_library before insert or update of movement_key, type, grip, program_id
  on public.exercises for each row execute function public.exercises_link_library();

-- Backfill existing blocks through the trigger.
update public.exercises set movement_key = movement_key;

-- Renaming an entry renames it in the owner's blocks.
create function public.library_rename() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.exercises e set name = new.name
   where e.library_id = new.id and public.program_owner(e.program_id) = new.user_id;
  return new;
end $$;
create trigger library_rename after update of name on public.exercise_library
  for each row when (old.name is distinct from new.name) execute function public.library_rename();

-- ---------------------------------------------------------------- search
-- Other people's visible entries. Every word must match the name, focus or description;
-- punctuation is ignored, so "pullups" finds "Weighted pull-ups". RLS hides private profiles.
create function public.search_exercises(q text default '')
returns table (id uuid, user_id uuid, owner_name text, name text, movement_key text, type text,
               discipline text, grip text, description text, image_path text,
               icon text, color text, focus text[], climbers int, mine boolean)
language sql stable security invoker set search_path = '' as $$
  with words as (
    select regexp_replace(w, '[^[:alnum:]]', '', 'g') as w
      from regexp_split_to_table(lower(left(coalesce(q, ''), 100)), '\s+') w
  )
  select l.id, l.user_id, coalesce(nullif(p.display_name, ''), 'Climber'), l.name, l.movement_key, l.type,
         l.discipline, l.grip, l.description, l.image_path,
         l.icon, l.color, l.focus,
         (select count(*)::int from public.exercise_library o
           where o.movement_key = l.movement_key and o.type = l.type and o.grip is not distinct from l.grip),
         exists (select 1 from public.exercise_library m
           where m.user_id = auth.uid() and m.movement_key = l.movement_key and m.type = l.type
             and m.grip is not distinct from l.grip)
    from public.exercise_library l
    join public.profiles p on p.id = l.user_id
   where l.user_id <> auth.uid()
     and not exists (
       select 1 from words
        where words.w <> ''
          and position(words.w in regexp_replace(
                lower(concat_ws(' ', l.name, l.grip, array_to_string(l.focus, ' '), l.description)), '[^[:alnum:]]', '', 'g')) = 0)
   order by (l.description is not null or l.image_path is not null) desc, l.created_at desc
   limit 50
$$;
revoke execute on function public.search_exercises(text) from public, anon;
grant execute on function public.search_exercises(text) to authenticated;
revoke execute on function public.exercises_link_library(), public.library_rename() from public, anon, authenticated;

-- ---------------------------------------------------------------- images
-- Private bucket. Path: <owner id>/<random>.jpg. The app shrinks photos to JPEG before upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-images', 'exercise-images', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create function public.can_view_folder(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
    where p.id::text = split_part(path, '/', 1) and public.can_view(p.id))
$$;
revoke execute on function public.can_view_folder(text) from public, anon;
grant execute on function public.can_view_folder(text) to authenticated;

create policy exercise_images_read on storage.objects for select to authenticated
  using (bucket_id = 'exercise-images' and public.can_view_folder(name));
create policy exercise_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'exercise-images' and split_part(name, '/', 1) = auth.uid()::text);
create policy exercise_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'exercise-images' and split_part(name, '/', 1) = auth.uid()::text);

-- ---------------------------------------------------------------- feed: the exercise's icon
create or replace view public.feed with (security_invoker = true) as
  select 'log'::text as kind, l.id, l.user_id, pr.display_name, l.logged_at as at,
         e.name as title, w.type, l.rpe, l.note,
         l.actual_sets, l.actual_reps, l.actual_seconds, l.actual_added_kg, l.actual_edge_mm,
         l.actual_minutes, l.actual_on_s, l.actual_off_s, l.actual_reps_per_set,
         w.target_sets, w.target_reps, w.target_seconds, w.target_added_kg, w.target_edge_mm,
         w.target_minutes, w.target_on_s, w.target_off_s, w.target_reps_per_set,
         null::text as grade, null::text as style, e.discipline,
         e.movement_key, lib.icon, lib.color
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
         null, null, null
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id;
