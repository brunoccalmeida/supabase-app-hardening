-- F-5 (docs/AUDIT_REPORT.md): an invite bound the invited address to the inviter's studio at once,
-- and the UNIQUE on studio_members.user_id then locked it there. An invite now records a pending
-- invitation, and membership starts only when the owner of the address accepts it.
--
-- The invitee reads, accepts and declines through server functions that check the signed-in user's
-- confirmed e-mail with the secret key: Supabase documents the access token's e-mail claim only as
-- "User's email address" (https://supabase.com/docs/guides/auth/jwt-fields), not as verified, and
-- user_metadata is editable by the user ("not a good place to store authorization
-- data", https://supabase.com/docs/guides/database/postgres/row-level-security). So no policy here
-- lets the invitee reach the table.

create table public.studio_invitations (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  email text not null check (email = pg_catalog.lower(email)),
  display_name text not null default '',
  created_at timestamptz not null default now(),
  unique (studio_id, email)
);

create index studio_invitations_email on public.studio_invitations (email);

alter table public.studio_invitations enable row level security;

revoke all on public.studio_invitations from public, anon, authenticated;
grant select, insert, delete on public.studio_invitations to authenticated;
grant select, insert, delete on public.studio_invitations to service_role;

create policy "Owners see their studio's invitations" on public.studio_invitations
  for select to authenticated using (public.is_studio_owner(studio_id));
create policy "Owners invite to their studio" on public.studio_invitations
  for insert to authenticated with check (public.is_studio_owner(studio_id));
create policy "Owners cancel their studio's invitations" on public.studio_invitations
  for delete to authenticated using (public.is_studio_owner(studio_id));

-- Turns the invitation p_invitation_id, addressed to p_email, into a trainer membership of
-- p_user_id, in one transaction. The caller (the acceptInvitation server function) has already
-- checked that p_email is p_user_id's confirmed e-mail.
-- Security invoker: it runs with the caller's rights, and only service_role may call it.
create function public.accept_studio_invitation(p_invitation_id uuid, p_user_id uuid, p_email text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  invitation public.studio_invitations;
begin
  delete from public.studio_invitations
  where id = p_invitation_id and email = pg_catalog.lower(p_email)
  returning * into invitation;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;

  insert into public.studio_members (studio_id, user_id, role, email, display_name)
  values (invitation.studio_id, p_user_id, 'trainer', invitation.email, invitation.display_name);
exception
  when unique_violation then
    raise exception 'You already belong to a studio' using errcode = '23505';
end;
$$;

revoke all on function public.accept_studio_invitation(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.accept_studio_invitation(uuid, uuid, text) to service_role;
