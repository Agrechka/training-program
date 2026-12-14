# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## The first friend request

The account in the `founder` table sends every new person a friend request. They accept or decline. Set it once, by hand, in the SQL editor (don't put the email in this repository):

```sql
insert into public.founder select id from auth.users where email = '<the email>';
```
