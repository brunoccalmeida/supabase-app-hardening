-- F-2 (docs/AUDIT_REPORT.md): the SECURITY DEFINER helpers that the RLS policies call lived in
-- public, an exposed schema, so any signed-in user could call them through /rest/v1/rpc.
-- Supabase's RLS guide: never create a security definer function in an exposed schema.
--
-- ALTER FUNCTION ... SET SCHEMA keeps each function's OID and privileges, and the policies refer
-- to the function by OID, so every policy follows it to private unchanged. authenticated keeps
-- EXECUTE, which the policies need because they run with the querying user's rights; it gets no
-- USAGE on private (20261128230812_booking_rate_limit.sql revokes it), which a stored reference
-- does not need.
alter function public.is_studio_owner(uuid) set schema private;
alter function public.is_studio_member(uuid) set schema private;
alter function public.trainer_has_client(uuid) set schema private;

-- A PL/pgSQL body looks its functions up by name at run time, so the appointment trigger, which
-- calls is_studio_owner, is redefined to call it in its new schema. The rest of the body is
-- unchanged from 20261127234658.
create or replace function public.check_appointment_write() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.studio_members where studio_id = new.studio_id and user_id = new.trainer_id) then
    raise exception 'Trainer is not part of this studio';
  end if;
  if auth.uid() is null or private.is_studio_owner(new.studio_id) then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'booked' then raise exception 'New appointments must be booked'; end if;
  else
    if new.client_id <> old.client_id or new.service_id <> old.service_id or new.starts_at <> old.starts_at
       or new.trainer_id <> old.trainer_id or new.studio_id <> old.studio_id or new.duration_minutes <> old.duration_minutes then
      raise exception 'Trainers can only change status and notes';
    end if;
    if new.status <> old.status and (old.status = 'cancelled' or new.status not in ('booked','completed')) then
      raise exception 'Only the owner can cancel or restore appointments';
    end if;
  end if;
  return new;
end $$;
