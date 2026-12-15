-- Profile pictures: a drawn character (avatar) or the person's own photo (photo_path), and a mantra under it.
-- Nothing chosen yet: the app draws a character picked from the person's id, so it never changes.
alter table public.profiles
  add column avatar jsonb check (avatar is null or (jsonb_typeof(avatar) = 'object' and pg_column_size(avatar) < 400)),
  add column photo_path text check (photo_path is null or (split_part(photo_path, '/', 1) = id::text and length(photo_path) < 120)),
  add column mantra text check (mantra is null or (length(mantra) between 1 and 100 and mantra = btrim(mantra)));

-- Own photos: one small JPEG in the person's folder of the private 'profile-photos' bucket.
-- Seen by whoever can see their profile, like their training.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 524288, array['image/jpeg']);

create policy profile_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and public.can_view_folder(name));
create policy profile_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and split_part(name, '/', 1) = auth.uid()::text);
create policy profile_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and split_part(name, '/', 1) = auth.uid()::text)
  with check (bucket_id = 'profile-photos' and split_part(name, '/', 1) = auth.uid()::text);
create policy profile_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and split_part(name, '/', 1) = auth.uid()::text);

-- "Delete my account" removes the photo first, so it checks this bucket too.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('exercise-images', 'report-screenshots', 'profile-photos') and split_part(name, '/', 1) = uid::text) then
    raise exception 'Some photos couldn’t be deleted yet. Please try again.';
  end if;
  delete from public.allowed_emails where email = (select lower(u.email) from auth.users u where u.id = uid);
  delete from auth.users where id = uid;
end $$;

-- Pictures for any list of people (friend requests, search, the Feed): the character is seen by everyone,
-- like the name; the photo and the mantra only by whoever can see the profile. Nothing for people blocked either way.
create function public.pictures(ids uuid[]) returns table (id uuid, avatar jsonb, photo_path text, mantra text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.avatar, case when public.can_view(p.id) then p.photo_path end, case when public.can_view(p.id) then p.mantra end
    from public.profiles p
   where p.id = any(ids[1:200]) and not public.blocked_between(p.id, auth.uid())
$$;
revoke execute on function public.pictures(uuid[]) from public, anon;
grant execute on function public.pictures(uuid[]) to authenticated;
