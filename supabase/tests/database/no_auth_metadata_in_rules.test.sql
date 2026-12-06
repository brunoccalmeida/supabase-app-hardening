-- Threat model row 2.7 (docs/THREAT_MODEL.md): no policy or function in the app's schemas reads a
-- user's Auth metadata. Any signed-in user can add, overwrite or remove fields in their own
-- user_metadata (auth.users.raw_user_meta_data), and Supabase's RLS guide warns that a policy
-- relying on it "can create security issues"
-- (https://supabase.com/docs/guides/database/postgres/row-level-security,
-- https://supabase.com/docs/guides/auth/managing-user-data). The app authorizes from
-- studio_members instead. app_metadata is checked too: the guide calls it a good place for
-- authorization data, but nothing here reads it today, and a JWT claim is only as fresh as the
-- token, so a new use of it is a design change that should update row 2.7 with this test.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- Controls: the checks below are not vacuous. The app's schemas hold policies with expressions
-- and functions with bodies.
select isnt_empty(
  $$
    select 1
    from pg_policies
    where schemaname in ('public', 'private')
      and coalesce(qual, with_check) is not null
  $$,
  'public and private hold policies with expressions'
);

select isnt_empty(
  $$
    select p.oid
    from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  $$,
  'public and private hold functions'
);

-- Matches the JWT claims (auth.jwt() -> 'user_metadata') and the auth.users columns
-- (raw_user_meta_data, raw_app_meta_data), in any letter case.
select is_empty(
  $$
    select schemaname || '.' || tablename || ': ' || policyname
    from pg_policies
    where schemaname in ('public', 'private')
      and concat_ws(' ', qual, with_check) ~* '(user|app)_metadata|raw_(user|app)_meta_data'
  $$,
  'no policy in public or private reads user or app metadata'
);

-- pg_get_functiondef, not prosrc: a SQL-standard body (BEGIN ATOMIC) leaves prosrc empty and is
-- kept in prosqlbody (https://www.postgresql.org/docs/17/catalog-pg-proc.html).
-- pg_get_functiondef reconstructs functions and procedures and raises an error on an aggregate,
-- so aggregates fall back to prosrc.
select is_empty(
  $$
    select p.pronamespace::regnamespace::text || '.' || p.proname
    from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and case
        when p.prokind in ('f', 'p') then pg_get_functiondef(p.oid)
        else p.prosrc
      end ~* '(user|app)_metadata|raw_(user|app)_meta_data'
  $$,
  'no function in public or private reads user or app metadata'
);

select * from finish();
rollback;
