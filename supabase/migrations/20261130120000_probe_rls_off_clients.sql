-- RED probe for #91, reverted in the same PR: RLS off on one table.
alter table public.clients disable row level security;
