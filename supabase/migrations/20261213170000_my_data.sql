-- Download my data, and delete my account.

-- Everything the app stores about the signed-in person. Who blocked them is left out: that's the
-- other person's data.
create function public.my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at) from auth.users u where u.id = uid),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = uid),
    'training_programs', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]') from public.cycles c where c.user_id = uid),
    'blocks', (select coalesce(jsonb_agg(to_jsonb(b) order by b.created_at), '[]') from public.programs b where b.user_id = uid),
    'block_exercises', (select coalesce(jsonb_agg(to_jsonb(e) order by b.created_at, e.sort_order), '[]')
      from public.exercises e join public.programs b on b.id = e.program_id where b.user_id = uid),
    'planned_sessions', (select coalesce(jsonb_agg(to_jsonb(w) order by b.created_at, w.week_no, w.session_no), '[]')
      from public.week_items w join public.programs b on b.id = w.program_id where b.user_id = uid),
    'logs', (select coalesce(jsonb_agg(to_jsonb(l) order by l.logged_at), '[]') from public.logs l where l.user_id = uid),
    'weekly_reviews', (select coalesce(jsonb_agg(to_jsonb(r) order by b.created_at, r.week_no), '[]')
      from public.week_reviews r join public.programs b on b.id = r.program_id where b.user_id = uid),
    'achievements', (select coalesce(jsonb_agg(to_jsonb(a) order by a.date), '[]') from public.achievements a where a.user_id = uid),
    'my_exercises', (select coalesce(jsonb_agg(to_jsonb(x) order by x.name), '[]') from public.exercise_library x where x.user_id = uid),
    'planned_blocks', (select coalesce(jsonb_agg(to_jsonb(x) order by x.seq), '[]') from public.plan_blocks x where x.user_id = uid),
    'pauses', (select coalesce(jsonb_agg(to_jsonb(x) order by x.start_date), '[]') from public.pauses x where x.user_id = uid),
    'comments_i_wrote', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]') from public.comments c where c.author_id = uid),
    'comments_on_my_training', (select coalesce(jsonb_agg(jsonb_build_object('from', c.author_name, 'body', c.body, 'created_at', c.created_at,
        'week_item_id', c.week_item_id, 'achievement_id', c.achievement_id) order by c.created_at), '[]')
      from public.comments c where c.author_id <> uid and (
        c.week_item_id in (select w.id from public.week_items w join public.programs b on b.id = w.program_id where b.user_id = uid)
        or c.achievement_id in (select a.id from public.achievements a where a.user_id = uid))),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'relation', m.relation)), '[]') from public.my_people() m));
end $$;

-- Deletes the sign-in, which takes everything above with it, and the email from the invitation list.
-- The app deletes the photos first, because only the storage service can; this refuses to leave any.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'exercise-images' and split_part(name, '/', 1) = uid::text) then
    raise exception 'Some photos couldn’t be deleted yet. Please try again.';
  end if;
  delete from public.allowed_emails where email = (select lower(u.email) from auth.users u where u.id = uid);
  delete from auth.users where id = uid;
end $$;

revoke execute on function public.my_data(), public.delete_my_account() from public, anon;
grant execute on function public.my_data(), public.delete_my_account() to authenticated;
