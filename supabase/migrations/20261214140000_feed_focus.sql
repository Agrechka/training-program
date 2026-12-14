-- What an exercise trains decides its colour (app/src/lib/look.ts), so friends' activity needs its tags.
-- The stored `color` is no longer used or written; the column stays for apps that aren't updated yet.
create or replace view public.feed with (security_invoker = true) as
  with circle as (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id
      from public.friendships f where f.accepted and auth.uid() in (f.requester_id, f.addressee_id)
    union select auth.uid()
  )
  select 'log'::text as kind, l.id, l.user_id, pr.display_name, l.logged_at as at,
         e.name as title, w.type, l.rpe, l.note,
         l.actual_sets, l.actual_reps, l.actual_seconds, l.actual_added_kg, l.actual_edge_mm,
         l.actual_minutes, l.actual_on_s, l.actual_off_s, l.actual_reps_per_set,
         w.target_sets, w.target_reps, w.target_seconds, w.target_added_kg, w.target_edge_mm,
         w.target_minutes, w.target_on_s, w.target_off_s, w.target_reps_per_set,
         null::text as grade, null::text as style, e.discipline,
         e.movement_key, lib.icon, lib.color, l.week_item_id, e.grip, lib.focus
    from public.logs l
    join public.week_items w on w.id = l.week_item_id
    join public.exercises e on e.id = l.exercise_id
    join public.profiles pr on pr.id = l.user_id
    left join public.exercise_library lib on lib.id = e.library_id
   where l.done and l.user_id in (select id from circle)
  union all
  select 'achievement', a.id, a.user_id, pr.display_name, a.created_at,
         a.name, null, null, a.note,
         null, null, null, null, null, null, null, null, null,
         null, null, null, null, null, null, null, null, null,
         a.grade, a.style, a.discipline,
         null, null, null, null, null, null
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id
   where a.user_id in (select id from circle);
