-- "Share your thoughts": a form in the app. A server function (supabase/functions/send-message) stores it here
-- and emails it to the owner with the sender's details, so nobody needs an email app.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  topic text check (topic in ('feedback', 'question', 'compliment', 'other')),
  body text not null check (length(trim(body)) between 1 and 4000),
  app_version text check (length(app_version) <= 40),
  device text check (length(device) <= 400),
  -- Set by the server function once the email went out.
  emailed_at timestamptz
);
create index messages_user on public.messages (user_id, created_at desc);
alter table public.messages enable row level security;
create policy messages_read on public.messages for select to authenticated using (user_id = auth.uid());
create policy messages_insert on public.messages for insert to authenticated
  with check (user_id = auth.uid() and emailed_at is null);
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (topic, body, app_version, device) on public.messages to authenticated;

-- At most 10 a day per person: each one is an email in the owner's inbox.
create function public.messages_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.messages m where m.user_id = new.user_id and m.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You sent 10 messages today. Please try again tomorrow.';
  end if;
  return new;
end $$;
create trigger messages_limit before insert on public.messages
  for each row execute function public.messages_limit();

alter function public.my_data() rename to my_data_before_messages;
create function public.my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.my_data_before_messages() || jsonb_build_object(
    'messages', coalesce((select jsonb_agg(to_jsonb(m) - 'user_id' order by m.created_at) from public.messages m where m.user_id = auth.uid()), '[]'::jsonb))
$$;
revoke execute on function public.messages_limit(), public.my_data(), public.my_data_before_messages() from public, anon, authenticated;
grant execute on function public.my_data() to authenticated;
