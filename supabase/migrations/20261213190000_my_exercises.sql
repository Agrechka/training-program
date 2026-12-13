-- "My exercises" shows what I made myself and what I chose to keep, not everything my blocks used.
-- The app knows which entries are recommended exercises (coach-core/src/catalog.ts); those only
-- show when saved.
alter table public.exercise_library add column saved boolean not null default false;

-- skip: "movement_key|type|grip" of the recommended exercises. Everyone who used one has an entry
-- for it, and those would crowd out what climbers made themselves.
drop function public.search_exercises(text);
create function public.search_exercises(q text default '', skip text[] default '{}')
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
     and not (concat_ws('|', l.movement_key, l.type, coalesce(l.grip, '')) = any(skip))
     and not exists (
       select 1 from words
        where words.w <> ''
          and position(words.w in regexp_replace(
                lower(concat_ws(' ', l.name, l.grip, array_to_string(l.focus, ' '), l.description)), '[^[:alnum:]]', '', 'g')) = 0)
   order by (l.description is not null or l.image_path is not null) desc, l.created_at desc
   limit 50
$$;
revoke execute on function public.search_exercises(text, text[]) from public, anon;
grant execute on function public.search_exercises(text, text[]) to authenticated;
