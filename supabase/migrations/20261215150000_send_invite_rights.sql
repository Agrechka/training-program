-- The server function send-invite checks the address is on the invitation list and signs with the founder's
-- name. The live project doesn't give its server role these rights by itself.
grant select on public.allowed_emails, public.founder to service_role;
