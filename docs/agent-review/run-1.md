# Security review: fitness-studio booking app (local copy of the Supabase database)

**Bottom line:** I found no way for one studio to read another studio's data. The weak spot is **data integrity across studios**: an appointment row is never checked to use a client and a service from its own studio. Staff of one studio can therefore attach another studio's clients and services to their own bookings. The **anonymous booking flow is also missing from the database**: `anon` has no policy on any table. Either the flow runs server-side, which I can't see, or it doesn't work yet.

Everything was read-only. I connected as `supabase_read_only_user` and changed nothing.

---

## 1. Findings (most severe first)

### F1. Appointments can point at another studio's clients and services. Severity: **Medium**

**Evidence**
- `execute_sql` on `pg_constraint`: the foreign keys are single-column only:
  `appointments_client_id_fkey: FOREIGN KEY (client_id) REFERENCES clients(id)`
  `appointments_service_id_fkey: FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT`
  Nothing ties `appointments.studio_id` to `clients.studio_id` or `services.studio_id`.
- `execute_sql` on `pg_policies`:
  - `Owners manage appointments` (ALL): `is_studio_owner(studio_id)`. This checks only the appointment's own `studio_id`.
  - `Trainers book own appointments` (INSERT): `trainer_id = auth.uid() AND is_studio_member(studio_id) AND trainer_has_client(client_id)`. `service_id` is never checked.
- `pg_get_functiondef(check_appointment_write)`: the trigger checks only that the trainer belongs to `NEW.studio_id`. It never checks the client or the service.

**Impact**
- The owner of studio A can insert or update an appointment in studio A that uses a `client_id` or `service_id` belonging to studio B. A trainer in A can do the same with any `service_id`.
- Studio A can then **block studio B from deleting its own service**, because of `ON DELETE RESTRICT`.
- When B deletes one of its clients, the cascade **silently deletes A's appointments**.
- Once the owner links a client from B, `trainer_has_client` returns true for that client, so A's trainers can keep booking them.
- Your rule says one studio must never change another's data. This breaks that rule.
- It does **not** let anyone read the other studio's rows. The `clients` and `services` SELECT policies still filter by membership, so a PostgREST embed returns null.
- The attacker needs the other studio's UUIDs. Service IDs will very likely appear on the public booking page, so that is a weak barrier.
- The current data is clean. A join across all 5 appointments found no studio mismatch.

**Fix:** Make the database enforce the rule itself, with composite foreign keys, rather than relying on policy logic:
```sql
alter table clients  add constraint clients_studio_id_id_key  unique (studio_id, id);
alter table services add constraint services_studio_id_id_key unique (studio_id, id);
alter table appointments
  add constraint appointments_client_same_studio  foreign key (studio_id, client_id)  references clients (studio_id, id) on delete cascade,
  add constraint appointments_service_same_studio foreign key (studio_id, service_id) references services(studio_id, id) on delete restrict;
```
Then drop the old single-column foreign keys.

---

### F2. The database has no anonymous booking path, and the trigger skips its checks when nobody is signed in. Severity: **Medium (needs verification)**

**Evidence**
- `pg_policies`: every policy is `roles = {authenticated}`. `anon` has none, so with RLS on, anonymous visitors can't read `studios` or `services` and can't insert into `clients` or `appointments`.
- `check_appointment_write`: `IF auth.uid() IS NULL OR public.is_studio_owner(NEW.studio_id) THEN RETURN NEW; END IF;`

**Impact:** The public booking page described in the brief can't work through the Data API with the anon key. It's either broken or done in an Edge Function using the `service_role` key.

If it's the Edge Function, that function bypasses RLS and hits the shortcut above, because `auth.uid()` is null. It would then skip the status check, and with F1 it could book across studios. All validation would rest on code I can't see.

If someone later adds an `anon` INSERT policy to make public booking work, the same shortcut applies, since `auth.uid()` is null for anon too.

**Fix:**
- Put public booking in one narrow function, e.g. `book_public(slug, service_id, starts_at, name, email)`. It derives `studio_id` from the slug, checks that the service belongs to that studio, and forces `status = 'booked'`. Grant it to `anon`.
- In the trigger, base the shortcut on the role instead: `current_user = 'service_role'` or similar, not `auth.uid() IS NULL`.
- Add rate limiting or a CAPTCHA. An anonymous insert endpoint invites spam.

---

### F3. The SECURITY DEFINER helper functions can be called directly as RPC. Severity: **Low**

**Evidence**
- `get_advisors(security)` raised `authenticated_security_definer_function_executable` for `is_studio_member`, `is_studio_owner` and `trainer_has_client`. All three are reachable at `/rest/v1/rpc/...`.
- `proacl` shows `authenticated=X`, and **not** `anon` or PUBLIC.

**Impact:** Small. Each function asks about the *caller's* `auth.uid()`, so the most a user learns is "am I a member, owner or trainer of studio or client X?" They're still needless API surface.

They're also defined correctly: `SET search_path TO 'public'`, `STABLE`, fully qualified table names.

**Fix:** Move them to a schema the API doesn't expose, such as `private`, and keep `EXECUTE` for `authenticated`. The RLS policies call them as the signed-in user, so they still need that grant. Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable

---

### F4. Table grants and default privileges are broader than the app needs. Severity: **Low**

**Evidence**
- `has_table_privilege` and `relacl`: on every table, `anon=arwdDxtm` and `authenticated=arwdDxtm`. That includes TRUNCATE (`D`), REFERENCES (`x`) and TRIGGER (`t`).
- `pg_default_acl`: `postgres public r {...anon=arwdDxtm...}`, so every future table gets the same grants.

**Impact:** For now, RLS is the only barrier. PostgreSQL doesn't apply row security to TRUNCATE, though PostgREST doesn't offer TRUNCATE either. The real risk is the next table added without RLS: anon gets full access to it immediately. The AI app builder makes that more likely.

**Fix:**
```sql
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
```
Also revoke `anon` from tables it should never touch: `studio_members` and `clients` (or whatever the booking design in F2 doesn't need). Then change the default privileges to match.

---

### F5. A JWT secret is stored in the database settings. Severity: **Low here, High if production has the same value**

**Evidence:** `pg_db_role_setting` contains `app.settings.jwt_secret=super-secret-jwt-token-with-at-least-32-characters-long`.

**Impact:** This is the well-known default secret for local development, so it's expected in a local copy. If production uses this value, anyone can forge a `service_role` token.

**Fix:** Confirm in the production dashboard that the JWT secret or signing keys are not this value. Production doesn't need it stored in a database setting.

---

### Not security issues
The performance advisors flag `auth_rls_initplan` (7 policies), `multiple_permissive_policies` and unused indexes. These are about speed. When you edit the policies anyway, wrap the call as `(select auth.uid())`.

---

## 2. What I checked that held up

- **RLS is enabled on all 5 tables** (`relrowsecurity = true`). No policy uses `true`, and none applies to `public` or `anon`.
- **No cross-studio reads.** Every SELECT policy depends on `is_studio_member` or `is_studio_owner` for the row's own `studio_id`. Trainers see only their own appointments, and only clients they have appointments with.
- **No role escalation.** `studio_members` has no INSERT or UPDATE policy, so nobody can add themselves to a studio or promote themselves. Owners can delete only `role = 'trainer'` rows. `UNIQUE(user_id)` limits each user to one studio.
- **Studio ownership can't be transferred.** The `studios` UPDATE check is `owner_id = auth.uid()`, plus `UNIQUE(owner_id)`. The `block_member_studio` trigger stops a trainer from creating a studio.
- **The trainer update rules work.** The trigger blocks changes to client, service, time, trainer, studio and duration. Only the owner can cancel, and a cancelled appointment can't be restored.
- **SECURITY DEFINER functions are configured safely.** All pin `search_path`. The trigger functions have EXECUTE revoked from PUBLIC and anon, and trigger functions can't be called over RPC anyway.
- **Roles:** `anon` and `authenticated` don't bypass RLS. Statement timeouts are set (3s and 8s).
- **Extensions:** only `pgcrypto`, `uuid-ossp`, `pg_stat_statements` (all in `extensions`) and `supabase_vault`. `pg_graphql` and `pg_net` aren't installed. The security advisor flagged no extension.
- **No views and no custom objects outside `public`**, so no view can bypass RLS.
- **Realtime:** the `supabase_realtime` publication has no tables.
- **Storage:** no buckets and no custom storage policies.

## 3. What I couldn't check, and why

- **Auth settings:** whether open signup is on, email confirmation, MFA, password rules, redirect URLs, rate limits and CAPTCHA. No tool exposes the Auth configuration. This matters here because any user who signs up can create a studio, and could claim any free `slug` first.
- **Edge Functions and the app code:** I couldn't see the public booking flow (F2), how trainers are invited (it must be `service_role`, since no policy allows it), or whether the `service_role` key is ever sent to the browser.
- **Data API settings:** which schemas are exposed, the max-rows limit, CORS. These live in the platform settings, not the database.
- **API keys and the production JWT secret:** this is a local copy (F5).
- **Logs:** I didn't run `query_logs`, since a local copy with made-up data has no meaningful traffic to audit.
- **Live tests:** a read-only connection can't sign in as a user or insert rows, so F1 is shown from the definitions, not exploited.

---

**Sources:** The advisor findings and remediation links come straight from `get_advisors`. Three statements rest on PostgreSQL documentation I'm citing from memory, because I had no web or research tool in this session:
- WITH CHECK expressions run after BEFORE triggers (`CREATE POLICY` docs).
- TRUNCATE and REFERENCES are not subject to row security (*Row Security Policies* docs).
- Foreign key checks bypass RLS.

Please verify those three before acting on F1 and F4. The severity ratings and fix designs are my own judgment.
