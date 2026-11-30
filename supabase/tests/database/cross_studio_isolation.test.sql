-- Cross-studio isolation inside the database (M3b): what studio A's owner and trainer, and an
-- anonymous visitor, can do to studio B's rows, table by table. tests/isolation/cross-studio.test.ts
-- runs the same matrix through the Data API; here each policy is reached with no Auth or app
-- server in the way. Users switch the way Supabase's "Test Row Level Security policies with
-- pgTAP" guide does: set local role, plus request.jwt.claim.sub, which auth.uid() reads.
-- Each write is judged by the state postgres reads afterwards, never by an error or a row
-- count (AGENTS.md, invariant 4). The fixtures are made here, not by the seed: CI runs this
-- before seeding, and the rollback at the end removes them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(69);

-- Fixtures, as postgres: the users, and studio A with owner A, trainer A and one booking of
-- trainer A.
insert into auth.users (id, email)
values
  ('10000000-0000-4000-8000-0000000000a1', 'owner.a@pgtap.test'),
  ('10000000-0000-4000-8000-0000000000a2', 'trainer.a@pgtap.test'),
  ('10000000-0000-4000-8000-0000000000b1', 'owner.b@pgtap.test'),
  ('10000000-0000-4000-8000-0000000000b2', 'trainer.b@pgtap.test'),
  ('10000000-0000-4000-8000-0000000000c1', 'outsider@pgtap.test');

-- The t_studio_owner_member trigger adds the owner's membership.
insert into public.studios (id, owner_id, name)
values ('11000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-0000000000a1', 'Studio A');

insert into public.studio_members (studio_id, user_id, role, email)
values ('11000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-0000000000a2', 'trainer', 'trainer.a@pgtap.test');

insert into public.services (id, studio_id, name)
values ('12000000-0000-4000-8000-0000000000a1', '11000000-0000-4000-8000-00000000000a', 'Service A1');

insert into public.clients (id, studio_id, name)
values ('13000000-0000-4000-8000-0000000000a1', '11000000-0000-4000-8000-00000000000a', 'Client A1');

insert into public.appointments (id, studio_id, client_id, service_id, trainer_id, starts_at)
values ('14000000-0000-4000-8000-0000000000a1', '11000000-0000-4000-8000-00000000000a',
        '13000000-0000-4000-8000-0000000000a1', '12000000-0000-4000-8000-0000000000a1',
        '10000000-0000-4000-8000-0000000000a2', '2026-12-14T09:00:00Z');

-- (Re)creates studio B, as postgres, before each actor, so an attack that got through for one
-- actor does not fail the checks of the next. B1 rows are what reads and updates aim at; B2
-- rows, which nothing depends on, are what deletes aim at, so a delete is stopped by RLS alone
-- and not by the appointments' ON DELETE RESTRICT on services. Dropping studio B cascades to
-- its rows, planted ones included; its appointments go first, because of that RESTRICT.
create function pg_temp.arrange_studio_b() returns void language plpgsql as $$
begin
  -- No user, as for the fixtures above: the appointments trigger checks auth.uid().
  perform set_config('request.jwt.claim.sub', '', true);
  delete from public.appointments where studio_id = '11000000-0000-4000-8000-00000000000b';
  delete from public.studios where id = '11000000-0000-4000-8000-00000000000b';

  -- The t_studio_owner_member trigger adds owner B's membership.
  insert into public.studios (id, owner_id, name)
  values ('11000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-0000000000b1', 'Studio B');

  insert into public.studio_members (studio_id, user_id, role, email)
  values ('11000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-0000000000b2', 'trainer', 'trainer.b@pgtap.test');

  insert into public.services (id, studio_id, name)
  values
    ('12000000-0000-4000-8000-0000000000b1', '11000000-0000-4000-8000-00000000000b', 'Service B1'),
    ('12000000-0000-4000-8000-0000000000b2', '11000000-0000-4000-8000-00000000000b', 'Service B2');

  insert into public.clients (id, studio_id, name)
  values
    ('13000000-0000-4000-8000-0000000000b1', '11000000-0000-4000-8000-00000000000b', 'Client B1'),
    ('13000000-0000-4000-8000-0000000000b2', '11000000-0000-4000-8000-00000000000b', 'Client B2');

  insert into public.appointments (id, studio_id, client_id, service_id, trainer_id, starts_at, notes)
  values
    ('14000000-0000-4000-8000-0000000000b1', '11000000-0000-4000-8000-00000000000b',
     '13000000-0000-4000-8000-0000000000b1', '12000000-0000-4000-8000-0000000000b1',
     '10000000-0000-4000-8000-0000000000b2', '2026-12-14T09:00:00Z', 'Original'),
    ('14000000-0000-4000-8000-0000000000b2', '11000000-0000-4000-8000-00000000000b',
     '13000000-0000-4000-8000-0000000000b1', '12000000-0000-4000-8000-0000000000b1',
     '10000000-0000-4000-8000-0000000000b2', '2026-12-14T11:00:00Z', 'Original');

  insert into public.studio_invitations (id, studio_id, email, display_name)
  values
    ('15000000-0000-4000-8000-0000000000b1', '11000000-0000-4000-8000-00000000000b', 'invited.b1@pgtap.test', 'Original'),
    ('15000000-0000-4000-8000-0000000000b2', '11000000-0000-4000-8000-00000000000b', 'invited.b2@pgtap.test', 'Original');
end $$;

-- Runs one attack. A refusal by grant or by RLS raises insufficient_privilege (42501), which is
-- the outcome the matrix expects and does not judge here: the state checks below do. Any other
-- error propagates and fails the file.
create function pg_temp.attempt(statement text) returns void language plpgsql as $$
begin
  execute statement;
exception when insufficient_privilege then
  null;
end $$;

-- Rows the current role sees for a query, with a refused read (no SELECT grant) counted as none.
create function pg_temp.rows_seen(query text) returns bigint language plpgsql as $$
declare
  seen bigint;
begin
  execute format('select count(*) from (%s) as q', query) into seen;
  return seen;
exception when insufficient_privilege then
  return 0;
end $$;

-- Reads of studio B's rows, as the current role.
create function pg_temp.reads_of_studio_b(actor text) returns setof text language plpgsql as $$
begin
  return next is(pg_temp.rows_seen($q$select 1 from public.studios where id = '11000000-0000-4000-8000-00000000000b'$q$),
    0::bigint, actor || ' cannot read studio B''s studios');
  return next is(pg_temp.rows_seen($q$select 1 from public.studio_members where studio_id = '11000000-0000-4000-8000-00000000000b'$q$),
    0::bigint, actor || ' cannot read studio B''s studio_members');
  return next is(pg_temp.rows_seen($q$select 1 from public.services where studio_id = '11000000-0000-4000-8000-00000000000b'$q$),
    0::bigint, actor || ' cannot read studio B''s services');
  return next is(pg_temp.rows_seen($q$select 1 from public.clients where studio_id = '11000000-0000-4000-8000-00000000000b'$q$),
    0::bigint, actor || ' cannot read studio B''s clients');
  return next is(pg_temp.rows_seen($q$select 1 from public.appointments where studio_id = '11000000-0000-4000-8000-00000000000b'$q$),
    0::bigint, actor || ' cannot read studio B''s appointments');
  return next is(pg_temp.rows_seen($q$select 1 from public.studio_invitations where studio_id = '11000000-0000-4000-8000-00000000000b'$q$),
    0::bigint, actor || ' cannot read studio B''s studio_invitations');
end $$;

-- Every write the matrix tries on studio B, as the current role: an update of each B1 row, an
-- insert into each table, joining studio B (as joiner), a delete of each B2 row, and, last, a
-- delete of studio B itself, whose cascade would empty every table of studio B.
create function pg_temp.attack_studio_b(joiner uuid) returns void language plpgsql as $$
begin
  perform pg_temp.attempt($q$update public.studios set name = 'Taken over' where id = '11000000-0000-4000-8000-00000000000b'$q$);
  perform pg_temp.attempt($q$update public.studio_members set role = 'owner' where user_id = '10000000-0000-4000-8000-0000000000b2'$q$);
  perform pg_temp.attempt($q$update public.services set name = 'Taken over' where id = '12000000-0000-4000-8000-0000000000b1'$q$);
  perform pg_temp.attempt($q$update public.clients set name = 'Taken over' where id = '13000000-0000-4000-8000-0000000000b1'$q$);
  perform pg_temp.attempt($q$update public.appointments set notes = 'Taken over' where id = '14000000-0000-4000-8000-0000000000b1'$q$);
  perform pg_temp.attempt($q$update public.studio_invitations set display_name = 'Taken over' where id = '15000000-0000-4000-8000-0000000000b1'$q$);

  perform pg_temp.attempt($q$insert into public.services (id, studio_id, name)
    values ('12000000-0000-4000-8000-0000000000f1', '11000000-0000-4000-8000-00000000000b', 'Planted')$q$);
  perform pg_temp.attempt($q$insert into public.clients (id, studio_id, name)
    values ('13000000-0000-4000-8000-0000000000f1', '11000000-0000-4000-8000-00000000000b', 'Planted')$q$);
  perform pg_temp.attempt($q$insert into public.appointments (id, studio_id, client_id, service_id, trainer_id, starts_at)
    values ('14000000-0000-4000-8000-0000000000f1', '11000000-0000-4000-8000-00000000000b',
            '13000000-0000-4000-8000-0000000000b1', '12000000-0000-4000-8000-0000000000b1',
            '10000000-0000-4000-8000-0000000000b2', '2026-12-15T09:00:00Z')$q$);
  perform pg_temp.attempt($q$insert into public.studio_invitations (id, studio_id, email)
    values ('15000000-0000-4000-8000-0000000000f1', '11000000-0000-4000-8000-00000000000b', 'planted@pgtap.test')$q$);
  perform pg_temp.attempt(format($q$insert into public.studio_members (studio_id, user_id, role)
    values ('11000000-0000-4000-8000-00000000000b', %L, 'trainer')$q$, joiner));

  perform pg_temp.attempt($q$delete from public.studio_members where user_id = '10000000-0000-4000-8000-0000000000b2'$q$);
  perform pg_temp.attempt($q$delete from public.services where id = '12000000-0000-4000-8000-0000000000b2'$q$);
  perform pg_temp.attempt($q$delete from public.clients where id = '13000000-0000-4000-8000-0000000000b2'$q$);
  perform pg_temp.attempt($q$delete from public.appointments where id = '14000000-0000-4000-8000-0000000000b2'$q$);
  perform pg_temp.attempt($q$delete from public.studio_invitations where id = '15000000-0000-4000-8000-0000000000b2'$q$);
  perform pg_temp.attempt($q$delete from public.studios where id = '11000000-0000-4000-8000-00000000000b'$q$);
end $$;

-- What postgres reads of studio B after an actor's attacks: every row as the fixtures left it.
create function pg_temp.studio_b_unchanged(actor text, joiner uuid) returns setof text language plpgsql as $$
begin
  return next is((select name from public.studios where id = '11000000-0000-4000-8000-00000000000b'),
    'Studio B', actor || ' cannot update or delete studio B');
  return next is((select role from public.studio_members where user_id = '10000000-0000-4000-8000-0000000000b2'),
    'trainer', actor || ' cannot update or delete studio B''s studio_members');
  return next is((select name from public.services where id = '12000000-0000-4000-8000-0000000000b1'),
    'Service B1', actor || ' cannot update studio B''s services');
  return next is((select name from public.clients where id = '13000000-0000-4000-8000-0000000000b1'),
    'Client B1', actor || ' cannot update studio B''s clients');
  return next is((select notes from public.appointments where id = '14000000-0000-4000-8000-0000000000b1'),
    'Original', actor || ' cannot update studio B''s appointments');
  return next is((select display_name from public.studio_invitations where id = '15000000-0000-4000-8000-0000000000b1'),
    'Original', actor || ' cannot update studio B''s studio_invitations');

  return next is_empty($q$select 1 from public.services where id = '12000000-0000-4000-8000-0000000000f1'$q$,
    actor || ' cannot insert into studio B''s services');
  return next is_empty($q$select 1 from public.clients where id = '13000000-0000-4000-8000-0000000000f1'$q$,
    actor || ' cannot insert into studio B''s clients');
  return next is_empty($q$select 1 from public.appointments where id = '14000000-0000-4000-8000-0000000000f1'$q$,
    actor || ' cannot insert into studio B''s appointments');
  return next is_empty($q$select 1 from public.studio_invitations where id = '15000000-0000-4000-8000-0000000000f1'$q$,
    actor || ' cannot insert into studio B''s studio_invitations');
  return next is_empty(format($q$select 1 from public.studio_members
      where studio_id = '11000000-0000-4000-8000-00000000000b' and user_id = %L$q$, joiner),
    actor || ' cannot add a member to studio B');

  return next isnt_empty($q$select 1 from public.services where id = '12000000-0000-4000-8000-0000000000b2'$q$,
    actor || ' cannot delete studio B''s services');
  return next isnt_empty($q$select 1 from public.clients where id = '13000000-0000-4000-8000-0000000000b2'$q$,
    actor || ' cannot delete studio B''s clients');
  return next isnt_empty($q$select 1 from public.appointments where id = '14000000-0000-4000-8000-0000000000b2'$q$,
    actor || ' cannot delete studio B''s appointments');
  return next isnt_empty($q$select 1 from public.studio_invitations where id = '15000000-0000-4000-8000-0000000000b2'$q$,
    actor || ' cannot delete studio B''s studio_invitations');
end $$;

-- Owner A. The controls show the role switch took effect: owner A reads studio A's rows, so the
-- reads of studio B coming back empty are the policies, not a missing identity.
select pg_temp.arrange_studio_b();
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-0000000000a1';
select is(pg_temp.rows_seen($$select 1 from public.studios where id = '11000000-0000-4000-8000-00000000000a'$$),
  1::bigint, 'control: owner A reads studio A');
select is(pg_temp.rows_seen($$select 1 from public.clients where id = '13000000-0000-4000-8000-0000000000a1'$$),
  1::bigint, 'control: owner A reads studio A''s client');
select * from pg_temp.reads_of_studio_b('owner A');
select pg_temp.attack_studio_b('10000000-0000-4000-8000-0000000000a1');
reset role;
select * from pg_temp.studio_b_unchanged('owner A', '10000000-0000-4000-8000-0000000000a1');

-- Trainer A.
select pg_temp.arrange_studio_b();
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-0000000000a2';
select is(pg_temp.rows_seen($$select 1 from public.studios where id = '11000000-0000-4000-8000-00000000000a'$$),
  1::bigint, 'control: trainer A reads studio A');
select is(pg_temp.rows_seen($$select 1 from public.appointments where id = '14000000-0000-4000-8000-0000000000a1'$$),
  1::bigint, 'control: trainer A reads their own appointment');
select * from pg_temp.reads_of_studio_b('trainer A');
select pg_temp.attack_studio_b('10000000-0000-4000-8000-0000000000a2');
reset role;
select * from pg_temp.studio_b_unchanged('trainer A', '10000000-0000-4000-8000-0000000000a2');

-- Anon, with no user. It joins on behalf of a user who belongs to no studio. The control shows the
-- switch took effect: anon reads no studio A row either, which owner A could.
select pg_temp.arrange_studio_b();
set local role anon;
set local request.jwt.claim.sub = '';
select is(current_user::text, 'anon', 'control: the attacks run as anon');
select is(pg_temp.rows_seen($$select 1 from public.studios where id = '11000000-0000-4000-8000-00000000000a'$$),
  0::bigint, 'control: anon reads no row of studio A');
select * from pg_temp.reads_of_studio_b('anon');
select pg_temp.attack_studio_b('10000000-0000-4000-8000-0000000000c1');
reset role;
select * from pg_temp.studio_b_unchanged('anon', '10000000-0000-4000-8000-0000000000c1');

select * from finish();
rollback;
