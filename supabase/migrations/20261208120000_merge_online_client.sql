-- #75 (F-6 follow-up, docs/AUDIT_REPORT.md): since F-6 every online booking creates its own
-- client record (source = 'online'), so a person who already is a client and books online
-- has two records. This function moves the online record's appointments to the studio's
-- existing client and deletes the online record, in one transaction: an error anywhere
-- undoes both steps.
--
-- SECURITY INVOKER, so it adds no privilege: it runs with the caller's rights and the RLS
-- policies decide, as when the owner moves an appointment and deletes a client one call at a
-- time. "Owners manage appointments" and "Owners manage clients" let the studio's owner do
-- both; a trainer has no update or delete policy on clients, and check_appointment_write
-- refuses a trainer's update of client_id.
create function public.merge_online_client(p_online_client_id uuid, p_into_client_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_studio_id uuid;
begin
  -- Under RLS: a record of another studio is not found. FOR UPDATE also needs an UPDATE policy
  -- on the row, which only the owner has. It locks the record until the end of the transaction:
  -- an appointment booked for it meanwhile waits on the foreign key check (FOR KEY SHARE) and
  -- then fails it, instead of being written between the move and the delete and then removed
  -- by ON DELETE CASCADE (postgresql.org/docs/17/explicit-locking.html, row-level locks).
  select c.studio_id into v_studio_id
  from public.clients c
  where c.id = p_online_client_id and c.source = 'online'
  for update;
  if not found then
    raise exception 'No online client record % in your studio', p_online_client_id;
  end if;

  -- Not left to the appointments' foreign key (F-1): an online record with no appointment left
  -- would otherwise be deleted "into" a client of another studio. RLS already hides other
  -- studios' clients while a user owns one studio only (studio_members UNIQUE (user_id));
  -- the comparison keeps the function right without that. 'staff' also refuses merging a
  -- record into itself, which would delete its appointments.
  if not exists (
    select 1 from public.clients c
    where c.id = p_into_client_id and c.studio_id = v_studio_id and c.source = 'staff'
  ) then
    raise exception 'Client % is not a staff-created client of the same studio', p_into_client_id;
  end if;

  update public.appointments a
  set client_id = p_into_client_id
  where a.client_id = p_online_client_id;

  -- A delete that RLS filters out removes no row and raises no error.
  delete from public.clients c where c.id = p_online_client_id;
  if not found then
    raise exception 'Only the studio owner can merge client records';
  end if;
end $$;

-- Postgres grants EXECUTE on a new function to PUBLIC, which anon inherits
-- (postgresql.org/docs/17/ddl-priv.html); Supabase's functions guide revokes it from public and
-- anon (supabase.com/docs/guides/database/functions). Only a signed-in owner needs it.
revoke execute on function public.merge_online_client(uuid, uuid) from public, anon;
grant execute on function public.merge_online_client(uuid, uuid) to authenticated;
