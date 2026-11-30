-- O-1 (docs/AUDIT_REPORT.md): anon and authenticated held TRUNCATE, REFERENCES, TRIGGER and
-- MAINTAIN on every table in public. The Data API does not use them, and TRUNCATE is not subject
-- to RLS. Each check reads the catalog, not an HTTP answer.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

-- Every relation that GRANT ... ON TABLE covers: tables, partitioned tables, views,
-- materialized views and foreign tables.
select is_empty(
  $$
    select c.relname, r.role, p.privilege
    from pg_class c
    cross join (values ('anon'), ('authenticated')) as r(role)
    cross join (values ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN')) as p(privilege)
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and has_table_privilege(r.role, c.oid, p.privilege)
  $$,
  'anon and authenticated hold no TRUNCATE, REFERENCES, TRIGGER or MAINTAIN on public relations'
);

-- The migrations run as postgres, so postgres's default privileges in public decide what a new
-- table grants. A table created here, as postgres, shows them.
create table public.o1_probe (id int);

select is_empty(
  $$
    select r.role, p.privilege
    from (values ('anon'), ('authenticated')) as r(role)
    cross join (values ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN')) as p(privilege)
    where has_table_privilege(r.role, 'public.o1_probe', p.privilege)
  $$,
  'a new table in public grants anon and authenticated none of them'
);

-- Control: the revoke is narrow. The new table still gets the Data API privileges from the same
-- default ACL entry, so the check above fails for the right reason if that entry is missing.
select ok(
  has_table_privilege('authenticated', 'public.o1_probe', 'SELECT'),
  'a new table in public still grants authenticated SELECT'
);

select * from finish();
rollback;
