-- The founder writes to herself to test "Share your thoughts": no daily limit for her. Everyone else keeps 10 a day.
create or replace function public.messages_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.founder f where f.user_id = new.user_id)
     and (select count(*) from public.messages m where m.user_id = new.user_id and m.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You sent 10 messages today. Please try again tomorrow.';
  end if;
  return new;
end $$;
