-- O-1 (docs/AUDIT_REPORT.md): anon and authenticated held TRUNCATE, REFERENCES, TRIGGER and
-- MAINTAIN on every table in public, from the platform's default privileges. Supabase's
-- "Hardening the Data API": the Data API does not use these privileges, but SQL that runs as
-- anon or authenticated can, and TRUNCATE is not subject to RLS. Grant the minimum each role
-- needs. SELECT, INSERT, UPDATE and DELETE stay as they are; RLS decides those.
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;

-- New tables: the migrations run as postgres, whose default privileges in public grant them
-- (a per-schema entry, so a per-schema revoke removes it; PostgreSQL 17, ALTER DEFAULT
-- PRIVILEGES). supabase_admin's own entry in public cannot be changed from here: postgres is
-- not a member of supabase_admin (Supabase troubleshooting, "Can't change the default
-- privileges of supabase_admin in the public schema"); it covers only objects supabase_admin
-- creates.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;
