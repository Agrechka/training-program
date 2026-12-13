-- Names are unique, so nobody can pass for someone else. Capitals, spaces and punctuation don't
-- count: "Ann Lee", "ann.lee" and "AnnLee" are the same name.
create function public.name_key(name text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(lower(normalize(name, NFKC)), '[^[:alnum:]]', '', 'g')
$$;
update public.profiles set display_name = null where public.name_key(display_name) = '';
create unique index profiles_name on public.profiles (public.name_key(display_name));
alter table public.profiles add constraint display_name_ok
  check (char_length(display_name) <= 40 and public.name_key(display_name) <> '');

-- A renamed person's old name can be taken by someone else, so their comments follow the new one.
create function public.rename_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.comments set author_name = coalesce(new.display_name, 'Climber') where author_id = new.id;
  return new;
end $$;
create trigger rename_comments after update of display_name on public.profiles
  for each row when (old.display_name is distinct from new.display_name) execute function public.rename_comments();
revoke execute on function public.rename_comments() from public, anon, authenticated;

-- New people are told once that the founder is their friend and sees their training.
alter table public.profiles add column welcomed boolean not null default false;
create function public.needs_welcome() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p, public.founder f
    where p.id = auth.uid() and not p.welcomed and public.are_friends(f.user_id, p.id))
$$;
revoke execute on function public.needs_welcome() from public, anon;
grant execute on function public.needs_welcome() to authenticated;
