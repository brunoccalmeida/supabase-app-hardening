-- PROBE (M4, #26): disables RLS on one table so both RLS gates must fail. Reverted in this PR.
alter table public.clients disable row level security;
