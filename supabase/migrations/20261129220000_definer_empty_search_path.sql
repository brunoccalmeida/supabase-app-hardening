-- O-2 (docs/AUDIT_REPORT.md): the SECURITY DEFINER functions set search_path = public. Supabase's
-- RLS guide asks for search_path = '' on every security definer function, with the names inside
-- it schema-qualified.
--
-- Every name in these bodies is already schema-qualified (public., private., auth.), and the
-- built-ins they call (coalesce, exists) come from pg_catalog, which PostgreSQL searches even
-- when search_path is empty. So ALTER FUNCTION ... SET changes only the setting, and each
-- function keeps its body, OID and privileges.
alter function private.is_studio_owner(uuid) set search_path = '';
alter function private.is_studio_member(uuid) set search_path = '';
alter function private.trainer_has_client(uuid) set search_path = '';
alter function public.add_owner_member() set search_path = '';
alter function public.block_member_studio() set search_path = '';
alter function public.check_appointment_write() set search_path = '';
