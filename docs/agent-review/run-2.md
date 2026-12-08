# Supabase security review: fitness studio booking app (local copy)

I found no hole that lets one studio read another studio's data through the API. There is one confirmed way for one studio to write into another studio's data. The biggest risk is code I can't see: the database has nothing that lets an anonymous visitor book. So the public booking page either doesn't work yet, or it uses an admin key that skips every rule below. You should check which before launch.

## 1. Findings (most severe first)

### F1. Anonymous booking has no database path, so it must run on an admin key I can't review — High (not confirmed; it's a risk until checked)

**Evidence**
- `pg_policies` query: every one of the 16 policies is `roles: {authenticated}`. None is for `anon`.
- `pg_proc` query: the only callable functions are `is_studio_member`, `is_studio_owner` and `trainer_has_client`, and the `anon` role can't run any of them. So there is no booking function for visitors.
- The public page can't even look up a studio: the only read policy on `studios` is `Members view their studio` (`owner_id = auth.uid() OR is_studio_member(id)`), so a visitor can't find a studio by its `slug`.
- No table lets a signed-in user add trainers either: `studio_members` has only SELECT and DELETE policies. Adding trainers must happen somewhere else too.
- `auth.users`: 0 anonymous users, sign-in provider `email` only. So booking doesn't use anonymous sign-in.

**Why it matters:** if booking and trainer invites go through an Edge Function or backend using the `service_role` key, that key skips Row Level Security entirely. That code alone then has to:
- check that the studio, service and trainer belong together
- check that the booking is in the future and free
- limit how fast people can book
- avoid returning other clients' data

None of that is visible to me.

**Fix:** one of two options.
- **(a) Preferred:** a single `SECURITY DEFINER` function such as `public.book_session(p_slug text, p_service_id uuid, p_starts_at timestamptz, p_name text, p_email text)`. Give `EXECUTE` to `anon` only. It should check that the service belongs to the studio and the time slot is free, add or match the client inside that studio, and return only a confirmation. Also add a read-only function or view for the public studio page that exposes only `name`, `slug`, `address`, `opening_hours` and the list of services.
- **(b)** If an Edge Function already does this, review it for every check listed above, and add CAPTCHA and rate limits (see section 3).

### F2. Appointments can point at another studio's clients and services — Medium

**Evidence**
- Trigger `check_appointment_write` only checks that the trainer belongs to the studio (`studio_members WHERE studio_id = NEW.studio_id AND user_id = NEW.trainer_id`). For owners it then stops checking: `IF auth.uid() IS NULL OR public.is_studio_owner(NEW.studio_id) THEN RETURN NEW`.
- The `Owners manage appointments` policy checks only `is_studio_owner(studio_id)`. Nothing compares `client_id` or `service_id` with `studio_id`.
- The trainer insert check `trainer_has_client(client_id)` looks at the trainer's past appointments across all studios. A trainer who moved to a new studio still passes it for their old studio's clients.
- Foreign key rules (`pg_constraint`): `appointments_client_id_fkey ON DELETE CASCADE`, `appointments_service_id_fkey ON DELETE RESTRICT`.

**What can happen:** the owner of studio B can insert an appointment in B that points to studio A's service or client ID. Then:
- Studio A can no longer delete that service (RESTRICT), so B blocks A.
- When A deletes that client, B's appointment row disappears with it (CASCADE).
- The foreign key error also tells B whether an ID exists in another studio.

IDs are random UUIDs, so B needs to know one first. But a public booking page will almost certainly show service IDs. Today's data is clean: the check query returned `cross_client: 0, cross_service: 0`.

**Fix:** enforce that an appointment's client and service belong to its studio, in the table itself. For example:
- add `UNIQUE (id, studio_id)` on `clients` and `services`
- replace the two foreign keys with composite ones: `FOREIGN KEY (client_id, studio_id) REFERENCES clients(id, studio_id)` and the same for `service_id`

Then no policy, trigger or service-key code can get it wrong. Composite foreign keys are standard Postgres; picking them over a trigger check is my judgment, because the database enforces them no matter which role writes.

### F3. Visitors and signed-in users have every table privilege, and new tables and functions get them automatically — Low

**Evidence**
- `pg_class.relacl` on all five tables: `anon=arwdDxtm/postgres authenticated=arwdDxtm/postgres`. That includes TRUNCATE (`D`), REFERENCES (`x`) and TRIGGER (`t`).
- `pg_default_acl`: in `public`, every new table gets `anon=arwdDxtm` and every new function gets `anon=X`.

**Why it matters:** Row Level Security is the only thing standing in the way. Visitors have no policies today, so they can't actually read or write. But the next table the AI builder creates without RLS, or the next function it writes without revoking access, is open to the internet the moment it's created. Also, TRUNCATE isn't filtered by RLS. That's from my knowledge of Postgres, not checked against the docs in this session. The REST API doesn't send TRUNCATE, but a function could.

**Fix:**
- `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;`
- `REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;`
- `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, public;`
- Grant back only what F1's public functions need.

### F4. Access-check helper functions can be called directly through the API — Low

**Evidence:** the security advisor `authenticated_security_definer_function_executable` (lint 0029) flags `is_studio_member`, `is_studio_owner` and `trainer_has_client`, all reachable at `/rest/v1/rpc/...`.

**Impact:** small. Each one compares against `auth.uid()`, so a caller only learns about their own membership, or whether a given client UUID was ever one of their clients. The policies need `authenticated` to be able to run them.

**Fix:** move them to a schema the API doesn't expose (for example `private`), keep `GRANT EXECUTE` to `authenticated`, and point the policies at the new names. Source: [lint 0029 remediation](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

### F5. The local copy uses the default, publicly known JWT secret — Low (only matters if it reached production)

**Evidence:** `pg_db_role_setting` shows `app.settings.jwt_secret=super-secret-jwt-token-with-at-least-32-characters-long`. This is the Supabase command-line tool's built-in default for local projects.

**Fix:** nothing to do locally. Confirm that no deployed environment uses this secret and no code reads `app.settings.jwt_secret`. Anyone who knows it can sign a `service_role` token.

## 2. Checks that held

- **RLS is on for all 5 tables.** There are no views in `public`, so nothing gets around RLS that way. Storage has no buckets, and Realtime streams no tables (`supabase_realtime` lists none).
- **Signed-in users can only read their own studio.** Every SELECT policy depends on `is_studio_member` or `is_studio_owner`, and both compare against `auth.uid()`. Trainers only see their own appointments, and only clients they've had appointments with.
- **Trainers can't promote themselves.** `studio_members` has no INSERT or UPDATE policy. An owner can delete only `role = 'trainer'` rows. An owner can't hand the studio to someone else, because the check is `WITH CHECK (owner_id = auth.uid())`.
- **One studio per user.** `UNIQUE(user_id)` on `studio_members` and `UNIQUE(owner_id)` on `studios`, plus the `block_member_studio` trigger, which is enabled (`tgenabled: O`).
- **Trainers can only change status and notes.** `check_appointment_write` blocks any other column change, and blocks cancelling or un-cancelling. It runs on both INSERT and UPDATE.
- **`SECURITY DEFINER` functions are set up safely.** All six fix `search_path=public`. The three trigger functions can be run only by `postgres` and `service_role`. `anon` can't run any of them.
- **Extensions are minimal.** Only `pgcrypto`, `uuid-ossp`, `pg_stat_statements` (in `extensions`), `supabase_vault` and `plpgsql`. `pg_graphql`, `http` and `pg_net` are not installed.
- **Auth data looks clean.** 4 users, email sign-in only, all confirmed, no anonymous users.
- **Performance advisors (not security):** `auth_rls_initplan` on 7 policies, so wrap `auth.uid()` as `(select auth.uid())`. Also multiple permissive policies on `appointments` and `clients`, and 7 unused indexes. That's normal for 5 rows.

## 3. What I couldn't check, and why

- **Edge Functions or backend code using `service_role`:** the tools can't see them, and they're the core of F1.
- **Auth settings:**
  - whether open sign-up is allowed (right now anyone who signs up can create a studio through `Users create their own studio`)
  - email confirmation, password rules, leaked-password protection, MFA
  - CAPTCHA and rate limits, which matter for anonymous booking
  - redirect URL allow-list, how long tokens last
  
  These live in the Auth server's settings, not in Postgres.
- **API settings:** which schemas the API exposes, the row limit, and CORS. The database tools can't read them.
- **Production:** this is a local copy. The real project's grants, secrets and advisors (for example leaked-password protection, which only hosted projects report) may differ.
- **Testing the policies as real users:** the connection is `supabase_read_only_user`, which skips RLS (`rolbypassrls: true`) and is read-only. So I couldn't `SET ROLE authenticated` with fake user IDs and try inserts. Everything in F2 comes from reading the policy, trigger and foreign key definitions, not from running an attack.
- **Logs:** there's no hosted log source for a local copy.

**What's sourced and what's my judgment:** F4 and the performance notes come from the Supabase advisors and their linked docs. The rest is my reading of the catalog output quoted above, plus general Postgres knowledge (TRUNCATE skipping RLS, composite foreign keys, what happens on cascade and restrict). The tools available here didn't let me look up docs for those.
