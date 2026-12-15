-- The server function send-message reads the sender's name, marks a message as emailed, and takes back
-- one that couldn't be emailed. The live project doesn't give its server role these rights by itself.
grant select (id, display_name) on public.profiles to service_role;
grant select, update (emailed_at), delete on public.messages to service_role;
