# Security review: fitness studio booking app (local copy)

**Bottom line:** I found no path in the database that lets one studio read another studio's data. I did find one proven way for one studio to change another's data (finding 1). The bigger launch risk sits outside what I could inspect. Nothing in the database lets an anonymous visitor book (or even read a studio's public page), so the public booking feature must run with the `service_role` key somewhere. That key skips every Row Level Security (RLS) rule. Whatever code holds it is the real security boundary for booking, and I couldn't see it (finding 2).

One limitation shaped everything below: this connection isn't allowed to switch to the `anon` or `authenticated` roles (`permission denied to set role "authenticated"`). So I worked out what each policy allows by reading it, not by running queries as an owner, a trainer, an outsider or an anonymous visitor.

**Sources:** The PostgreSQL and Supabase behaviour I rely on comes from the official docs linked below. I quoted those from memory and didn't fetch them in this session, because only the Supabase tools were available. The severities and fixes are my own judgment.

---

## 1. Findings (most severe first)

### F1. An appointment can point to another studio's client or service: **Medium**

**Evidence**
- I listed the constraints with `execute_sql` on `pg_constraint`. `appointments` has three separate one-column foreign keys: `FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE`, `FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT` and `FOREIGN KEY (studio_id) REFERENCES studios(id)`. Nothing requires the client or service to belong to the same studio as the appointment.
- From `pg_policies`: `Owners manage appointments` checks only `is_studio_owner(studio_id)`. `Trainers book own appointments` checks `trainer_id = auth.uid() AND is_studio_member(studio_id) AND trainer_has_client(client_id)`. Neither looks at the service's studio.
- From `pg_proc`: `check_appointment_write()` checks only that the trainer belongs to `NEW.studio_id`. For owners, and for any caller where `auth.uid() IS NULL` (that is, `service_role`), it then returns straight away.
- Foreign key checks ignore RLS. The PostgreSQL docs say "referential integrity checks … always bypass row security" ([ddl-rowsecurity](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)). So studio B can reference studio A's rows without being able to read them.

**Impact**
- **Blocking deletes:** Studio B's owner or trainer creates an appointment that uses one of studio A's `service_id`s. Service IDs are probably visible on A's public booking page. Because that foreign key is `ON DELETE RESTRICT`, A can no longer delete the service, and A can't see or remove the appointment that blocks it.
- **Existence check:** whether the insert succeeds or fails with a foreign key error tells B whether one of A's IDs exists.
- **Same gap in public booking:** the booking path described in F2 gets no check from the trigger either.

Studio B can't *read* A's client through this. RLS on `clients` still applies when the API joins the tables.

**Fix:** use composite foreign keys, so the database itself rules out mismatched studios.
```sql
alter table clients  add constraint clients_studio_id_id_key  unique (studio_id, id);
alter table services add constraint services_studio_id_id_key unique (studio_id, id);
alter table appointments
  drop constraint appointments_client_id_fkey,
  drop constraint appointments_service_id_fkey,
  add constraint appointments_client_fk  foreign key (studio_id, client_id)  references clients (studio_id, id) on delete cascade,
  add constraint appointments_service_fk foreign key (studio_id, service_id) references services(studio_id, id) on delete restrict;
```
Run the same check first on the production data. In this copy, all 5 appointments already match their client's and service's studio.

### F2. Public booking has no database-side rules, so it must use `service_role`: **Medium (unverified, so treat as the top follow-up)**

**Evidence**
- From `pg_policies`: all 16 policies are `roles = {authenticated}`. None applies to `anon`.
- From `pg_proc`: no function grants EXECUTE to `anon`. The three helper functions have `proacl` `{postgres, authenticated, service_role}`.
- As a result, an anonymous visitor can't read `studios` or `services` (needed to show the public page), can't create a `clients` row and can't create an `appointments` row.

**Impact:** The feature either doesn't work yet or runs through a server, Edge Function or builder backend that uses the `service_role` key, which skips RLS ([Supabase API keys docs](https://supabase.com/docs/guides/api/api-keys)). In that case none of these policies protects booking. That code alone decides which studio, client, service, trainer and time a visitor can write, and how often. In the database, the trigger skips almost all of its checks on that path (`IF auth.uid() IS NULL … THEN RETURN NEW`). If the key ever reaches the browser bundle, any visitor can read and change every studio's data.

**Fix:**
- Replace the `service_role` path with one narrow function that `anon` may call. For example, `book_session(slug, service_id, starts_at, name, email)` as `SECURITY DEFINER` with a pinned `search_path` (`set search_path = ''` or fully qualified names). It should:
  - find the studio by slug;
  - require that the service belongs to that studio;
  - check that the time is in the future and inside opening hours;
  - insert the client and appointment itself;
  - return only a confirmation.
- Add a read-only function or view for the public page that returns only the public columns (name, address, hours, services).
- Add CAPTCHA or rate limiting so bots can't flood studios with fake bookings.
- If you keep the `service_role` path, review that code before launch and confirm the key never ships to the client.

### F3. Broad table grants for `anon`/`authenticated`, and the defaults repeat them for future objects: **Low**

**Evidence**
- From `pg_class.relacl`: every table has `anon=arwdDxtm` and `authenticated=arwdDxtm`. That includes **TRUNCATE (`D`)**, TRIGGER (`t`) and REFERENCES (`x`).
- From `pg_default_acl` on `public`: new tables get the same privileges, and new functions get `anon=X`, meaning `anon` can execute them.

**Why it matters:** At the moment RLS is the only thing stopping `anon`, because `anon` uses none of the tables. PostgreSQL doesn't apply RLS to TRUNCATE ([ddl-rowsecurity](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)). The Data API doesn't offer TRUNCATE, so this isn't exploitable today. But if a future AI-builder change creates a table without RLS, turns RLS off, or adds a function, it's exposed to anonymous visitors immediately.

**Fix:**
```sql
revoke all on all tables in schema public from anon;
revoke truncate, trigger, references on all tables in schema public from authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
```
Then grant `anon` only what F2's design needs.

### F4. `SECURITY DEFINER` helper functions can be called through the API: **Low**

**Evidence:** The `get_advisors(security)` lint `authenticated_security_definer_function_executable` flags `is_studio_member`, `is_studio_owner` and `trainer_has_client`, which can be called at `/rest/v1/rpc/…` ([remediation](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)).

**Impact:** Small. Each function only answers questions about the caller's own `auth.uid()`, so a user learns nothing about other people. The exception is an existence check on IDs, the same as in F1.

**Fix:** Move the helpers to a schema the API doesn't expose (for example `private`). Keep `EXECUTE` for `authenticated`, because the policies still need it, and update the policies to the new names. Supabase's RLS guide recommends keeping security-definer functions out of exposed schemas.

### F5. Trainers get broad booking and client access: **Low (design check)**

**Evidence:**
- `Trainers book own appointments` lets a trainer book *any* time, as often as they like, for any client they've had at least once (`trainer_has_client`). The service can come from any studio (see F1), and nothing prevents overlapping bookings.
- `Trainers view their clients` shows the full `clients` row, including `notes`, `phone` and `email`.

**Fix:**
- Decide whether owner-only `notes` should be hidden from trainers. If so, move them to a separate table or expose trainers to a view without that column.
- To block double-booking, add an exclusion constraint on `(trainer_id, tstzrange(starts_at, starts_at + duration))`. This needs the `btree_gist` extension, which is available but not installed.

### Not security: performance advisor results
- **`auth_rls_initplan`** (7 policies): replace `auth.uid()` with `(select auth.uid())`.
- **Several policies for the same action** on `appointments` and `clients`: worth tidying, but not a risk.
- **Unused indexes:** expected with 5 rows.

---

## 2. Checks that held
- **RLS is on for all 5 tables** (`list_tables`: `rls_enabled: true`). There are no other tables, views or materialized views in any non-system schema.
- **Every policy is restricted to `authenticated`**, and none uses `USING (true)`.
- **Studio isolation on reads:**
  - `studios`, `services` and `studio_members` require membership (`is_studio_member`) or ownership.
  - `clients` and `appointments` require ownership of the studio, or for trainers, membership plus their own rows.
- **Owners can't hand a studio to someone else or take one over:** the `studios` UPDATE policy's WITH CHECK is `owner_id = auth.uid()`.
- **No self-promotion:** `studio_members` has no INSERT or UPDATE policy, and owners can delete only `role = 'trainer'` rows.
- **One studio per user:**
  - `studio_members.user_id` is UNIQUE.
  - `studios.owner_id` is UNIQUE.
  - The trigger `t_studio_block_member` stops an existing member from creating a studio.
  - `t_studio_owner_member` adds the owner's membership row automatically.
- **Trainers can't change who, what, when or where:** the trigger `t_appointments_check` (BEFORE INSERT OR UPDATE) limits trainers to changing `status` and `notes`, and only an owner can cancel or restore an appointment.
- **Functions:**
  - All 7 have a pinned `search_path=public`.
  - Trigger functions can't be executed by `anon` or `authenticated`.
  - `anon` can't execute the helpers.
  - The one function that `PUBLIC` can execute is `update_updated_at_column`. It's a trigger function, so it can't be called through the API.
- **Schema privileges:** `anon` and `authenticated` have USAGE only on `public`, not CREATE.
- **Extensions:** only `pgcrypto`, `uuid-ossp` and `pg_stat_statements` (in `extensions`) plus `vault`. `pg_graphql` isn't installed, so there's no GraphQL endpoint to secure separately.
- **Storage:** no buckets and no storage policies.
- **Realtime:** the `supabase_realtime` publication contains no tables.
- **Auth users:** all 4 test users are confirmed and none is anonymous.

## 3. What I couldn't check, and why
- **Running queries as each role:** `SET ROLE anon/authenticated` is denied for this MCP connection. Before launch, test the cross-studio cases with real sessions: owner A reading B, trainer A writing B, an anonymous visitor reading everything, and the F1 insert.
- **The booking code and where the `service_role` key lives** (Edge Functions, the builder's backend, the frontend bundle): the tools don't show them. This matters most because of F2.
- **Auth settings:** whether signup is open, email confirmation, leaked-password protection, MFA, redirect URLs, rate limits, CAPTCHA. The tools don't expose Auth configuration.
- **API and platform settings:** exposed schemas, network restrictions, SSL enforcement, CORS. These aren't exposed either.
- **JWT secret:** this copy has `app.settings.jwt_secret = super-secret-jwt-token-with-at-least-32-characters-long`, which is the publicly known local default. That's expected for a local stack. Make sure production uses its own secret or signing keys, because anyone who knows the secret can create a `service_role` token.
- **Whether production matches this copy:** the 5 migrations have UUID names, and I can't compare them with the live project.
- **Logs:** I didn't query them, since a local copy with fictional data has no real traffic to examine.
