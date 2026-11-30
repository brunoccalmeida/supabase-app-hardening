-- O-2 (docs/AUDIT_REPORT.md): the SECURITY DEFINER functions set search_path = public instead of
-- ''. Supabase's RLS guide asks for search_path = '' on every security definer function, with the
-- names inside it schema-qualified. Each check reads the catalog, not an HTTP answer.
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

-- Control: the check below is not vacuous. The app's schemas hold SECURITY DEFINER functions
-- (the RLS helpers in private, the studio and appointment triggers in public).
select isnt_empty(
  $$
    select p.oid
    from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and p.prosecdef
  $$,
  'public and private hold SECURITY DEFINER functions'
);

-- ALTER FUNCTION ... SET search_path = '' stores the entry as search_path="" in proconfig.
select is_empty(
  $$
    select p.pronamespace::regnamespace::text || '.' || p.proname, p.proconfig
    from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and p.prosecdef
      and not coalesce('search_path=""' = any (p.proconfig), false)
  $$,
  'every SECURITY DEFINER function in public and private sets search_path to empty'
);

select * from finish();
rollback;
