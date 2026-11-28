-- F-8 (docs/AUDIT_REPORT.md): a per-visitor rate limit on the public booking server function
-- createBooking, which writes with the secret key, so no RLS policy limits it.
--
-- Attempts are counted per visitor in a table outside the exposed schemas, as in Supabase's
-- "Rate limit per IP" example (https://supabase.com/docs/guides/api/securing-your-api). The
-- server function claims an attempt through claim_booking_attempt before it writes anything.

create schema if not exists private;

create table private.booking_attempts (
  id bigint generated always as identity primary key,
  -- The client's IPv4 address, or the /64 of its IPv6 address: one IPv6 host gets a whole /64
  -- and makes new random addresses inside it (RFC 4291 section 2.5.1, RFC 8981 section 3.4).
  visitor cidr not null,
  created_at timestamptz not null default now()
);

create index booking_attempts_visitor_created_at on private.booking_attempts (visitor, created_at);
create index booking_attempts_created_at on private.booking_attempts (created_at);

-- Only the server, with the secret key, reaches the table.
revoke all on schema private from public, anon, authenticated;
revoke all on private.booking_attempts from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, insert, delete on private.booking_attempts to service_role;

-- Records one booking attempt from p_client_ip and answers whether it is within the limit:
-- at most 5 attempts per visitor (IPv4 address or IPv6 /64) in the last hour. Attempts over the
-- limit are not recorded, so a visitor who stops is let through again an hour after their first
-- counted attempt.
-- Security invoker: it runs with the caller's rights, and only service_role may call it.
create function public.claim_booking_attempt(p_client_ip inet)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  visitor_key cidr := pg_catalog.network(pg_catalog.set_masklen(
    p_client_ip, case pg_catalog.family(p_client_ip) when 6 then 64 else 32 end
  ));
  recent integer;
begin
  -- Serialise the attempts of one visitor, so parallel requests cannot all read a count under the
  -- limit before any of them is recorded.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(visitor_key::text, 0));

  -- An IP address is personal data: each attempt deletes those past the window.
  delete from private.booking_attempts where created_at < now() - interval '1 hour';

  select count(*) into recent
  from private.booking_attempts
  where visitor = visitor_key and created_at >= now() - interval '1 hour';

  if recent >= 5 then
    return false;
  end if;

  insert into private.booking_attempts (visitor) values (visitor_key);
  return true;
end;
$$;

revoke all on function public.claim_booking_attempt(inet) from public, anon, authenticated;
grant execute on function public.claim_booking_attempt(inet) to service_role;
