-- O-7 (docs/AUDIT_REPORT.md): the policy "Members see their team" let every member read every
-- membership row of their studio, so a trainer read the owner's and colleagues' e-mail and role,
-- which no trainer screen uses. Supabase's Data API hardening guide asks for "the minimum
-- privileges each role needs" (https://supabase.com/docs/guides/api/hardening-data-api). A trainer
-- now reads only their own row; the owner, the whole team.
--
-- What else reads studio_members keeps working: the app's studioQuery asks for the caller's own
-- row, and the helper private.is_studio_member and the triggers are SECURITY DEFINER functions
-- owned by postgres, the table's owner, which bypasses RLS because it is not forced here.
drop policy "Members see their team" on public.studio_members;
create policy "Members see their own row, owners the team" on public.studio_members
  for select to authenticated
  using (user_id = auth.uid() or private.is_studio_owner(studio_id));
