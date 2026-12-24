# Audit report

Security review of the Supabase configuration (RLS, auth, keys) of the app in this repository, as
it came out of the AI app builder (tag `generated-baseline`; how it was generated:
[GENERATION.md](GENERATION.md)). This is a configuration review, not a penetration test.

## Executive summary

**What was reviewed:** the database layer (grants, RLS, functions, triggers), the server code that
holds the secret key, the hosted project's platform and Auth settings, and the abuse paths open to
anonymous visitors. Database and server attacks ran against a local copy of the generated app;
hosted settings were read, then the fixes were applied there in a second window
([hosted project state](#hosted-project-state)). Not covered: see [Limitations](#limitations).

**Bottom line:** studios cannot read each other's data, and the secret key stays on the server. The
risks sit in what the app lets people do to each other: an anonymous visitor could flood a studio's
calendar (F-8, now mitigated by a bot check and a per-visitor rate limit), and any signed-up user
could bind someone else's e-mail to their studio (F-5, now fixed: an invite waits for the invitee
to accept). As generated, the app also cannot onboard real
users, since Auth e-mail still runs on the built-in service (O-5; custom SMTP is configured but not
yet applied, and needs the client's own sending domain).

| Severity | Findings |
| --- | --- |
| High | [F-8](#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar) calendar flood by an anonymous visitor (mitigated); [F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio) invites lock an e-mail into the inviter's studio (fixed); [F-4](#f-4-the-database-accepts-connections-from-any-ip-address) database open to any IP, a missing layer of defence that only matters if the database password leaks (fixed, applied to the hosted project) |
| Medium | [F-3](#f-3-ssl-is-not-enforced-on-database-connections) SSL not enforced on direct connections (fixed, applied to the hosted project); [F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone) public booking filed under an existing client (fixed); [F-9](#f-9-the-password-policy-accepts-six-character-passwords) six-character passwords (fixed, applied to the hosted project; no leaked-password check on the Free plan) |
| Low | [F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client) cross-studio references (fixed); [F-2](#f-2-security-definer-helpers-are-callable-through-the-data-api) privileged helpers callable through the API (fixed); [F-7](#f-7-concurrent-public-bookings-can-double-book-a-trainer) double booking under concurrency (fixed); [F-10](#f-10-the-app-sends-no-security-response-headers) no security response headers (fixed) |

**Recommended order of fixes** (reviewer's judgment: cheapest risk reduction first, and nothing that
widens a finding before its fix):

1. **Hosted project settings, no code** (versioned in `supabase/config.jsonc`): network restrictions (F-4), SSL enforcement (F-3), password
   policy (F-9, together with the two forms).
2. **Public booking:** unconfirmed booking requests with limits (F-8, F-6), and a database
   constraint against overlaps (F-7).
3. **Invites:** a pending invitation the invitee accepts (F-5), **before** configuring custom SMTP
   (O-5), which makes F-5 reachable on the hosted project.
4. **Hardening:** studio-scoped references (F-1), helpers out of the exposed schema (F-2), security
   response headers (F-10), and the observations (O-1 to O-4, O-6, O-7).

## Scope

| Part | Status |
| --- | --- |
| Database layer: grants, RLS per table and operation, `SECURITY DEFINER` functions, triggers, views, Security Advisor, SSL enforcement, network restrictions | Done (this version) |
| Keys and server-side access: server functions that use the secret key, the auth middleware, trainer invites, committed `.env`, legacy keys, front-end bundle, session token hand-off | Done (this version) |
| Auth settings and abuse paths: hosted Auth settings against the production checklist, fake bookings in volume, Storage and Edge Functions | Done (this version) |
| Production build at run time: passive ZAP scan of the public pages, in CI ([#122](https://github.com/brunoccalmeida/supabase-app-hardening/issues/122)) | Done (this version); no active or authenticated scan |

## Method

- **Evidence comes from the database, not from HTTP status.** An update or delete blocked by RLS
  can answer `200` with zero rows, so every write test checks what is left in the database
  afterwards.
- **Database layer:** the generator's migrations, read from the `generated-baseline` tag, are applied
  unchanged to a local Supabase stack (Supabase CLI 3.4.0, Postgres 17), seeded with two
  fictional studios, each with an owner and a trainer who can sign in
  ([`scripts/seed/`](../scripts/seed/)). Attacks go through the Data API with the publishable key and
  a signed-in user's token, as a real client would.
- **Server-side layer:** the app runs locally (`bun run dev`) against the same seeded stack, with
  the code at the `generated-baseline` tag. Server functions are called over HTTP directly, the way
  their client stub calls them, not only through the UI: TanStack Start server functions are
  "same-origin RPC endpoints", and access control is whatever the handler or its middleware
  checks ([server functions](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions)).
  The front-end bundle is read from a production build (`bun run build`).
- **Hosted project:** settings the repository cannot show (exposed schemas, grants on the hosted
  database, SSL enforcement, network restrictions, Security Advisor, Auth Site URL and Redirect URLs,
  API keys, JWT signing keys, Auth providers, password and OTP settings, rate limits, attack
  protection, SMTP, MFA, Storage buckets, Edge Functions) were read from the dashboard and with
  read-only SQL. Nothing was changed there, and no request was sent to the hosted Auth server.
- **Severity:** [OWASP Risk Rating Methodology](https://owasp.org/www-community/OWASP_Risk_Rating_Methodology):
  likelihood and impact are each the average of their 0–9 factors (below 3 low, 3 to below 6
  medium, 6 to 9 high), combined in the method's severity matrix. Technical impact is used, since the
  app has no real business behind it. Each finding shows its factor scores in this order (likelihood factors: skill, motive, opportunity, size, ease of discovery, ease of exploit, awareness, intrusion detection; impact factors: confidentiality, integrity, availability, accountability); the scores are the reviewer's judgment.
- **Finding template:** where, problem, who can do it, impact, proof (command or query and its
  output, plus the database state after any write), severity with its factor scores, and the fix
  direction. Fixes are chosen and tested in a later phase.
- **Sources:** each recommendation cites the official documentation it comes from; anything not
  backed by a source is labelled as the reviewer's judgment.

## Hosted project state

The hosted project had been paused. It was restored on 2026-11-28 (API back at 16:14 UTC) only to
read its settings. What the sources say about a restore, and what they leave out:

- Supabase says a restored project "will return to its previous state, including data and
  configurations"
  ([free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), "Restoring a
  paused project"). The page does not list which configurations, and does not name SSL enforcement
  or network restrictions.
- Supabase also says "Free projects will move to the latest minor version when their paused
  project is restored" ([upgrading](https://supabase.com/docs/guides/platform/upgrading)): service
  versions may change on restore. Here Postgres was `17.12.0.002` in the backup taken before the
  restore and after the first two restores.
- Every hosted setting below is **observed after that restore** and taken as the state the builder
  left, on the strength of the pausing page. Not verified: no setting was read before the restore,
  so the backup below is the only before-and-after comparison. Two settings this review changed
  (network restrictions and SSL enforcement) were still applied after a later pause and restore
  (see the end of this section).
- Before restoring, the database backup offered by the dashboard was downloaded (dump taken
  2026-11-28 00:53:55, Postgres `17.12.0.002`). Its grants and function definitions match what was
  read after the restore. The backup is not published: it contains account data.
- After the restore: Postgres `17.12.0.002`, Auth `2.199.0`, PostgREST `17.1`. The last applied
  migration is the builder's last one (`20261127235048`). Auth and PostgREST versions before the
  restore were not recorded.

The project was paused again after these reads, and restored a second time on 2026-11-30 (started
01:31 UTC) only to apply the fixes
([#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)); it was paused again
afterward. After this restore, Postgres was still `17.12.0.002` and the database held no rows in `studios`, `clients`,
`services`, `appointments` or `auth.users`. In that window, in this order:

1. `supabase db push` applied the eight fix migrations (`20261128223351` to `20261129220000`).
2. `supabase ssl-enforcement update --experimental --enable-db-ssl-enforcement` turned SSL
   enforcement on (F-3).
3. The minimum password length was set to 15 in the dashboard (Authentication → Sign In /
   Providers → Email), with password requirements left empty (F-9). The CLI has no targeted
   command for Auth settings, and `supabase config push` would also have sent this repository's
   local-only Auth settings: `supabase config diff` showed it would turn e-mail confirmation and
   TOTP off and replace the Site URL and the Redirect URLs.
4. `supabase network-restrictions update --experimental` with no address applied empty allow
   lists (F-4), last,
   since it also blocks the CLI's own connection.

Then the hosted Security Advisor, rerun in the dashboard, reported no errors, warnings or
suggestions. A third window the same night (restored at 02:08 UTC, paused again at 02:16 UTC)
changed nothing that stayed: it probed the routes the second window had left out, with the
prober's addresses allowed for a few minutes and removed (F-4). The network restrictions and SSL
enforcement were still applied after the pause. Custom SMTP (O-5) and the hosted Site URL and Redirect URLs (O-4) were not applied:
they wait for the client's sending domain and a public deployment
([#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87)). O-7's migration and
the F-6 merge's ([#75](https://github.com/brunoccalmeida/supabase-app-hardening/issues/75)) came
after these windows and are not on the hosted project yet.

## Inventory of the exposed schemas

Exposed through the Data API (hosted dashboard, Data API settings): `public` and `graphql_public`;
"Automatically expose new tables" is off. `graphql_public` has no tables or functions of the app.

`public` holds 5 tables, all with RLS enabled, no views, and 7 functions. Grants on the hosted
database, read with `information_schema.role_table_grants` (`MAINTAIN` read from the ACL):

| Table | `anon` | `authenticated` |
| --- | --- | --- |
| `studios`, `services`, `clients`, `appointments` | `REFERENCES`, `TRIGGER`, `TRUNCATE`, `MAINTAIN` | all |
| `studio_members` | `REFERENCES`, `TRIGGER`, `TRUNCATE`, `MAINTAIN` | `SELECT`, `DELETE`, `REFERENCES`, `TRIGGER`, `TRUNCATE`, `MAINTAIN` |

| Function | Kind | `EXECUTE` (besides `postgres`, `service_role`) |
| --- | --- | --- |
| `is_studio_owner`, `is_studio_member`, `trainer_has_client` | `SECURITY DEFINER`, used in policies | `authenticated` |
| `add_owner_member`, `block_member_studio`, `check_appointment_write` | `SECURITY DEFINER` trigger | none |
| `update_updated_at_column` | `SECURITY INVOKER` trigger | `PUBLIC` (so `anon` and `authenticated`) |

Policies: 16, all `TO authenticated`; none for `anon`. On the schema `public`, `anon`,
`authenticated` and `service_role` have `USAGE` but not `CREATE`.

Storage and Edge Functions: not used. The generated code calls neither (no `supabase.storage` or
`functions.invoke`), and the hosted project has no Storage bucket and no deployed Edge Function.

## Auth settings

Read in the hosted dashboard after the restore (Authentication pages), against the
[production checklist](https://supabase.com/docs/guides/security/production-checklist) and the
[password security](https://supabase.com/docs/guides/auth/password-security) guide.

| Setting | Observed | Recommendation | Result |
| --- | --- | --- | --- |
| Providers | Email only; anonymous sign-ins and manual linking off | (none) | Matches the app, which only signs in with e-mail and password |
| Allow new users to sign up | On | (none) | Needed: owners sign themselves up |
| Confirm email | On | "Enable email confirmations" | Holds |
| Secure email change | On | (none) | Holds: both addresses must confirm |
| Email OTP expiration | 3600 s (OTP length 8) | "Use 3600 seconds (1 hour) or lower" | Holds, at the limit |
| Minimum password length | 6 | "Anything less than 8 characters is not recommended" | [F-9](#f-9-the-password-policy-accepts-six-character-passwords) |
| Password requirements | None | "Use the strongest option of requiring digits, lowercase and uppercase letters, and symbols" | Part of [F-9](#f-9-the-password-policy-accepts-six-character-passwords) as rated; the fix keeps none, following NIST SP 800-63B-4 (see its status) |
| Prevent use of leaked passwords | Off ("Only available on Pro plan and above"; the project is on Free) | "Prevent the use of leaked passwords" | [F-9](#f-9-the-password-policy-accepts-six-character-passwords) |
| CAPTCHA (bot and abuse protection) | Disabled | (not on the checklist) | Noted in F-9 |
| Custom SMTP | Off: Auth e-mail goes through the built-in service | "Use a custom SMTP server for Auth emails" | [O-5](#observations) (configured, not yet applied; [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87)) |
| Rate limit for sending e-mails | 2 per hour, per project (fixed while the built-in service is used) | (none) | [O-5](#observations) (4 per hour once custom SMTP is applied), [F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio) |
| Rate limits for sign-ups and sign-ins, token verifications, token refreshes | 30, 30 and 150 requests per 5 minutes per IP address (the dashboard values) | (none) | Noted in F-9 |
| MFA | TOTP enabled on the project; SMS off. The app offers no enrollment screen | "If your application needs a higher level of security, set up multi-factor authentication" | Not used by the app ([limitations](#limitations)) |

## Findings

| ID | Finding | Severity |
| --- | --- | --- |
| [F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client) | An appointment can point at another studio's service or client | Low (fixed) |
| [F-2](#f-2-security-definer-helpers-are-callable-through-the-data-api) | `SECURITY DEFINER` helpers are callable through the Data API | Low (fixed) |
| [F-3](#f-3-ssl-is-not-enforced-on-database-connections) | SSL is not enforced on database connections | Medium (fixed) |
| [F-4](#f-4-the-database-accepts-connections-from-any-ip-address) | The database accepts connections from any IP address | High (fixed) |
| [F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio) | Any signed-up user can lock any e-mail address into their studio | High (fixed) |
| [F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone) | A public booking is filed under an existing client by e-mail alone | Medium (fixed) |
| [F-7](#f-7-concurrent-public-bookings-can-double-book-a-trainer) | Concurrent public bookings can double-book a trainer | Low (fixed) |
| [F-8](#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar) | One anonymous visitor can fill a studio's whole online calendar | High (mitigated) |
| [F-9](#f-9-the-password-policy-accepts-six-character-passwords) | The password policy accepts six-character passwords | Medium (fixed) |
| [F-10](#f-10-the-app-sends-no-security-response-headers) | The app sends no security response headers | Low (fixed) |

### F-1: An appointment can point at another studio's service or client

- **Where:** `public.appointments`; policies `Owners manage appointments` and
  `Trainers book own appointments`
  ([first migration](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/supabase/migrations/20261127233325_a91ee6c9-6aac-49df-a5a3-6e4c4f44eca9.sql), [later migration](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/supabase/migrations/20261127234348_98192bb2-07c6-4895-a2ec-36b0e7056b43.sql), at the `generated-baseline` tag).
- **Problem:** the policies check that the appointment's `studio_id` belongs to the caller, but
  nothing checks that `service_id` and `client_id` belong to that same studio. The foreign keys only
  require the rows to exist.
- **Who can do it:** any signed-up user, since signing up lets a user create their own studio.
  Service IDs are public: the booking page `/book/<slug>` returns every service ID of a studio to
  anyone. Client IDs are not exposed anywhere found so far.
- **Impact:** the owner of studio A can create, in studio A, an appointment that uses studio B's
  service. `appointments.service_id` is `ON DELETE RESTRICT`, so studio B can then no longer delete
  that service, and cannot see or remove the appointment that blocks it. A foreign `client_id` is
  accepted the same way, but `appointments.client_id` is `ON DELETE CASCADE`: studio B deleting its
  client silently deletes studio A's appointment, so the harm falls on the attacker's own data. No
  data of studio B was read in these tests.
- **Proof** (local stack, seeded data; `A_OWNER_TOKEN` and `B_OWNER_TOKEN` are the owners' access
  tokens):

  ```shell
  # Owner A books, in studio A, studio B's "Group class" (ID taken from /book/studio-b)
  curl -X POST "$API/rest/v1/appointments" -H "apikey: $PUBLISHABLE_KEY" \
    -H "Authorization: Bearer $A_OWNER_TOKEN" -H "Content-Type: application/json" \
    -d '{"studio_id":"a0000000-0000-4000-8000-000000000001",
         "client_id":"a0000000-0000-4000-8000-000000000ca1",
         "service_id":"b0000000-0000-4000-8000-0000000005b1",
         "trainer_id":"a0000000-0000-4000-8000-0000000000a1",
         "starts_at":"2026-12-10T10:00:00Z"}'
  # -> 201 Created

  # Owner B removes all of studio B's appointments for that service, then the service
  curl -X DELETE "$API/rest/v1/appointments?service_id=eq.b0000000-0000-4000-8000-0000000005b1" ...
  # -> 200, studio B's 2 appointments returned
  curl -X DELETE "$API/rest/v1/services?id=eq.b0000000-0000-4000-8000-0000000005b1" ...
  # -> 409, code 23503: violates foreign key constraint "appointments_service_id_fkey"
  ```

  Database state afterwards:

  ```sql
  select a.id, a.studio_id, a.service_id, s.studio_id as service_studio
  from appointments a join services s on s.id = a.service_id
  where a.studio_id <> s.studio_id;
  -- 1 row: studio_id a0000000-…0001, service_studio b0000000-…0001
  select id, studio_id from services where id = 'b0000000-0000-4000-8000-0000000005b1';
  -- 1 row: the service still exists
  ```

  The client path, on a freshly seeded database:

  ```shell
  # Owner A books, in studio A, studio B's client
  curl -X POST "$API/rest/v1/appointments" ... \
    -d '{"studio_id":"a0000000-0000-4000-8000-000000000001",
         "client_id":"b0000000-0000-4000-8000-000000000cb1",
         "service_id":"a0000000-0000-4000-8000-0000000005a1",
         "trainer_id":"a0000000-0000-4000-8000-0000000000a1",
         "starts_at":"2026-12-11T10:00:00Z"}'
  # -> 201 Created
  ```

  ```sql
  select a.studio_id, a.client_id, c.studio_id from appointments a
  join clients c on c.id = a.client_id where a.studio_id <> c.studio_id;
  -- 1 row: studio a0000000-…0001, client b0000000-…0cb1 of studio b0000000-…0001
  ```

- **Severity: Low.** Likelihood 5.25, medium (5, 4, 7, 6, 3, 5, 4, 8); impact 0.75, low (0, 1, 1, 1).
- **Fix (direction):** make the studio part of the reference, for example composite foreign keys
  `(studio_id, service_id)` and `(studio_id, client_id)` against unique `(studio_id, id)` keys, or
  check it in the policy or the existing trigger. Chosen and tested in the fix phase.
- **Status: fixed** ([#61](https://github.com/brunoccalmeida/supabase-app-hardening/issues/61)).
  A new migration makes the studio part of both references: `UNIQUE (id, studio_id)` on
  `services` and `clients`, and the foreign keys `appointments_service_id_fkey` and
  `appointments_client_id_fkey` now on `(service_id, studio_id)` and `(client_id, studio_id)`,
  with the same delete actions. Tested: owner A's insert with studio B's service or client, and an
  update of a studio A appointment to either, now leave no such row in the database. Not tested
  separately, from how PostgreSQL enforces a foreign key ([PostgreSQL 17, `REFERENCES`](https://www.postgresql.org/docs/17/sql-createtable.html)):
  the check runs on every write whoever makes it, the secret key and `SECURITY DEFINER` functions
  included, and `ON UPDATE NO ACTION`, the default, refuses moving a booked service or client to
  another studio. That is why the key was chosen over a check in the policy, which covers only
  RLS, or in a trigger on `appointments`, which would need its own code and would not see a change
  to the referenced row. Each key's columns lead an index, which the Security Advisor's
  `unindexed_foreign_keys` lint requires (an index in the other column order made it fire, checked
  locally).

### F-2: `SECURITY DEFINER` helpers are callable through the Data API

- **Where:** `public.is_studio_owner(uuid)`, `public.is_studio_member(uuid)`,
  `public.trainer_has_client(uuid)`, used inside the RLS policies.
- **Problem:** they run with their owner's privileges, which bypass RLS, and they live in `public`,
  an exposed schema, with `EXECUTE` granted to `authenticated`. Supabase: "A security definer
  function in an exposed schema is callable over the Data API with the creator's privileges" and
  "Never create one in a schema listed under 'Exposed schemas'"
  ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)).
- **Who can do it:** any signed-in user; `anon` has no `EXECUTE` on them.
- **Proof:** the hosted Security Advisor reports all three as warnings of lint
  [0029 `authenticated_security_definer_function_executable`](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable),
  "any signed-in user can call it through `POST /rest/v1/rpc/<name>`".
- **Impact today:** none shown. The three functions only answer about the caller
  (`auth.uid()`). On the local stack:

  ```shell
  curl -X POST "$API/rest/v1/rpc/is_studio_owner" -H "apikey: $PUBLISHABLE_KEY" \
    -H "Content-Type: application/json" -d '{"_studio_id":"b0000000-0000-4000-8000-000000000001"}'
  # anon -> 401 {"code":"42501","message":"permission denied for function is_studio_owner"}
  # same call with -H "Authorization: Bearer $A_OWNER_TOKEN" -> 200 false
  # rpc/is_studio_member {"_studio_id":"b0000000-…0001"} as owner A -> 200 false
  # rpc/trainer_has_client {"_client_id":"b0000000-…0cb1"} as owner A -> 200 false
  ```

  The risk is the pattern: any later change to these functions is reachable by
  every signed-in user with elevated privileges.
- **Severity: Low.** Likelihood 5.1, medium (3, 1, 7, 6, 9, 1, 6, 8); impact 0, low (0, 0, 0, 0).
- **Fix (direction):** move the helpers to a schema that is not exposed (the RLS guide's example
  uses `private`), keep `EXECUTE` for `authenticated` so the policies still work.
- **Status: fixed** ([#62](https://github.com/brunoccalmeida/supabase-app-hardening/issues/62)).
  A new migration moves the three helpers to `private`, a schema the Data API does not expose,
  with `ALTER FUNCTION ... SET SCHEMA`. The function keeps its identity and privileges, so every
  policy now calls `private.*` unchanged (read back from the local catalog); the appointment
  trigger, whose body calls `is_studio_owner` by name, is redefined to call it in `private`.
  `authenticated` keeps `EXECUTE`, which the policies need because they run with the querying
  user's rights ([PostgreSQL 17, `CREATE POLICY`](https://www.postgresql.org/docs/17/sql-createpolicy.html)),
  and gets no `USAGE` on `private`. Tested on the local stack: a signed-in user's `rpc` call to
  each helper now answers `PGRST202` (no such function), and naming the schema answers `PGRST106`
  (schema not exposed); owner and trainer A still read what each helper grants them. With `private`
  exposed on purpose (local probe), the call still failed with `42501`, for lack of `USAGE`. On the
  hosted project ([#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)),
  `supabase db advisors --type security --level info` reported the three lint 0029 warnings before
  the migrations were pushed and none after.

### F-3: SSL is not enforced on database connections

- **Where:** hosted project, Database → Settings → SSL configuration: "Enforce SSL on incoming
  connections" is off.
- **Recommendation it misses:** "Turn on SSL Enforcement in the Database > Settings > SSL
  Configuration section of the Dashboard"
  ([production checklist](https://supabase.com/docs/guides/security/production-checklist)).
- **Who can do it:** anyone on the network path of a client that connects to the database directly
  without SSL; not the app's visitors, since the app makes no direct connections.
- **Proof:** the setting above, read in the dashboard after the restore; no connection was attempted.
- **Impact:** only direct Postgres and pooler connections. The Data API used by the app already
  enforces TLS: "all HTTP APIs offered by Supabase (e.g., PostgREST, Storage, Auth) automatically
  enforce SSL" ([SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)). A
  client connecting directly without SSL would exchange query data in clear text, open to reading
  or tampering by anyone on the network path. The app itself makes no direct connections.
- **Not attributed:** no source found on whether new projects start with it off (pages searched:
  [SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement),
  [free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing),
  [upgrading](https://supabase.com/docs/guides/platform/upgrading)), so this report does not say
  whether it is the builder's choice or the platform default.
- **Severity: Medium.** Likelihood 4.6, medium (6, 4, 4, 2, 7, 1, 4, 9); impact 4.25, medium (6, 3, 1, 7).
  It needs a client that connects directly without SSL and someone on its network path: ease of
  exploit is 1 (theoretical) because nothing in this project connects without SSL, and intrusion
  detection is 9 (not logged) because reading traffic on the network path leaves no trace on the
  server. A `psql` with `sslmode=disable` shows the setting to anyone who can reach the port (the
"Before" column below, probed on 2026-11-30 just before the fix), hence ease of discovery 7.
  The factor scores are the reviewer's judgment.
- **Fix (direction):** turn it on. Supabase warns that it "immediately closes existing connections
  that don't use SSL" ([SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)).
- **Status: fixed, applied to the hosted project**
  ([#57](https://github.com/brunoccalmeida/supabase-app-hardening/issues/57),
  [#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)).
  - **The change:** [`supabase/config.jsonc`](../supabase/config.jsonc) declares
    `db.ssl_enforcement.enabled: true`. The setting covers connections to Postgres, the shared
    pooler (Supavisor) and the dedicated pooler (PgBouncer)
    ([SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)).
  - **Nothing relies on a connection without SSL:** the app and its server functions reach the
    database only through supabase-js over HTTPS, and the repository has no Edge Functions. The
    only direct connection is the migration deploy, and CLI 3.4.0 tries TLS first when the
    connection string sets no `sslmode`
    ([`db-connection.sql-pg.layer.ts`](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/src/command-internal/db-connection.sql-pg.layer.ts)).
  - **Proof in the repository:** [`hosted-settings.test.ts`](../tests/config/hosted-settings.test.ts)
    checks what the file declares, not what the hosted project applies. The local stack does not
    apply SSL enforcement: with this config, the local Postgres still reported `ssl` off, and
    `bun run smoke` passed. No local test shows a connection without SSL being refused.
  - **Proof on the hosted project (2026-11-30):** applied with
    `supabase ssl-enforcement update --experimental --enable-db-ssl-enforcement`, not a
    `supabase config push` of this file (see [hosted project state](#hosted-project-state)), and
    read back by `supabase ssl-enforcement get --experimental` as `{"database": true}`. A `psql`
    connection with a wrong password through the IPv4 shared pooler
    (`aws-1-us-east-2.pooler.supabase.com:5432`), before the network restrictions:

    | `sslmode` | Before | After |
    | --- | --- | --- |
    | `require` | `password authentication failed for user "postgres"` | `password authentication failed for user "postgres"` |
    | `disable` | `password authentication failed for user "postgres"` | `(ESSLREQUIRED) SSL connection is required for user: postgres` |

    The other paths were probed in a third window, with the network restrictions on and the
    prober's address allowed (see the matrix under F-4): without SSL, port 6543 of the shared pooler
    also answers `ESSLREQUIRED`, and the direct host (IPv6) answers `no pg_hba.conf entry for host
    "<probe-ipv6>", user "postgres", database "postgres", no encryption`; with SSL both reach the
    password check.
  - **Still open:** the dedicated pooler (PgBouncer) was not probed; the endpoint table of
    [connecting to Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres) does not list it for the Free plan.

### F-4: The database accepts connections from any IP address

- **Where:** hosted project, Database → Settings → Network restrictions: none ("Your database can be
  accessed by all IP addresses"). This is the platform default: with no restrictions, "the allowed
  CIDRs list is empty" and "All IPs can connect"
  ([network restrictions](https://supabase.com/docs/guides/platform/network-restrictions)).
- **Recommendation it misses:** "Enable Network Restrictions in the Database > Settings > Network
  Restrictions section of the Dashboard" ([production checklist](https://supabase.com/docs/guides/security/production-checklist)).
- **Who can do it:** anyone on the internet who holds the database password, through a leak or a
  guess; without it, nobody.
- **Proof:** the setting above, read in the dashboard after the restore; no connection was attempted.
- **Impact:** the Postgres port and the pooler are reachable from anywhere; a connection still needs
  the database password. Restrictions do not cover the Data API or supabase-js.
- **Severity: High.** Likelihood 5.1, medium (6, 4, 0, 9, 9, 1, 4, 8); impact 8.5, high (9, 9, 9, 7).
  It only takes effect if the database password leaks or is guessed: the rating is for that
  scenario, as the method asks, and the finding is a missing layer of defence, not a way in by itself.
- **Fix (direction):** allow only the addresses that need direct access. Supabase notes that Edge
  Functions lose direct database access once restrictions apply
  ([network restrictions](https://supabase.com/docs/guides/platform/network-restrictions)) (the app does not use them; to be
  confirmed in the fix phase).
- **Status: fixed, applied to the hosted project**
  ([#56](https://github.com/brunoccalmeida/supabase-app-hardening/issues/56),
  [#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)).
  - **The change:** [`supabase/config.jsonc`](../supabase/config.jsonc) turns network restrictions
    on with empty IPv4 and IPv6 allow lists. The config template built into CLI 3.4.0 says an
    empty list blocks every address ("Set empty array to block all IPs"). No Supabase document
    says what an applied empty list does; the guide only says that, while restrictions were never
    applied, the list is empty and "All IPs can connect"
    ([network restrictions](https://supabase.com/docs/guides/platform/network-restrictions)). The
    hosted probes below show an applied empty list refusing the prober's IPv4 and IPv6 addresses
    on every route tried, consistent with that comment.
  - **The app needs no direct access:** the repository has no Edge Functions, and the app and its
    server functions reach the database only through supabase-js, which restrictions do not cover.
    Deploying migrations does: `supabase db push --remote` connects to Postgres through the
    pooler, and with the restrictions applied CLI 3.4.0 fails with `EADDRNOTALLOWED`.
  - **Procedure for a later migration deploy** (run once on 2026-11-30, with
    `supabase migration list --remote` as the operation):
    1. `supabase network-restrictions update --experimental --db-allow-cidr <deployer-ip>/32 --append`.
    2. Wait until `supabase network-restrictions get --experimental` shows `"status": "applied"`
       with the address in the list; right after the update it reads `"status": "stored"`.
    3. `supabase db push --remote`.
    4. `supabase network-restrictions update --experimental` with no address, which replaces the
       list with an empty one, and wait for `"status": "applied"` again.
  - **Proof in the repository:** [`hosted-settings.test.ts`](../tests/config/hosted-settings.test.ts)
    checks what the file declares, not what the hosted project applies. The local stack does not
    apply network restrictions: with this config, `bun run smoke` still connected to the local
    database directly (`supabase db reset`), so no local test shows a connection being refused.
  - **Proof on the hosted project (2026-11-30):** `supabase network-restrictions get --experimental`
    read `"entitlement": "allowed"` (the Free plan covers it), `0.0.0.0/0` and `::/0` before; then,
    after the update, empty IPv4 and IPv6 lists with `"status": "applied"`. Applied with
    `supabase network-restrictions update --experimental`, not a `supabase config push` of this
    file (see [hosted project state](#hosted-project-state)). A `psql` connection with a wrong
    password through the IPv4 shared pooler, with `sslmode=require`:
    - before: `password authentication failed for user "postgres"`;
    - after: `(EADDRNOTALLOWED) address not in tenant allow_list`, refused by the network before
      the password is checked.

    With `sslmode=disable` the answer after is still `ESSLREQUIRED` (F-3): observed, the missing
    SSL is reported before the address.
  - **Every route, allowed and not allowed (2026-11-30, third window):** after the second
    pause the project came back with the lists still empty and `"status": "applied"`, and SSL
    enforcement still on. A wrong password from one IPv4 address (shared pooler, `psql`) and one
    IPv6 address (direct host, Bun's built-in Postgres client); the direct host only has an IPv6
    address, and the shared pooler only IPv4 ("Direct connections are on IPv6, or on IPv4 if the
    project has the IPv4 add-on"; "The shared pooler is IPv4-only on every plan", [connecting to Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres)):

    | Route | Lists empty | Prober's `/32` and `/128` appended, `applied` | Lists empty again |
    | --- | --- | --- | --- |
    | Pooler `:5432`, TLS | `EADDRNOTALLOWED` | `password authentication failed` | `EADDRNOTALLOWED` |
    | Pooler `:5432`, no TLS | `ESSLREQUIRED` | `ESSLREQUIRED` | `ESSLREQUIRED` |
    | Pooler `:6543`, TLS | `EADDRNOTALLOWED` | `password authentication failed` | `EADDRNOTALLOWED` |
    | Pooler `:6543`, no TLS | `ESSLREQUIRED` | `ESSLREQUIRED` | `ESSLREQUIRED` |
    | Direct host (IPv6), TLS | connection timeout (15 s) | `password authentication failed` | connection timeout (15 s) |
    | Direct host (IPv6), no TLS | connection timeout (15 s) | `no pg_hba.conf entry … no encryption` | connection timeout (15 s) |

    The direct host does not answer a refused address at all; the same client reaching the
    password check once the address is allowed shows the timeout comes from the restrictions, not
    from the client or the network. The expected answers were written before the run, except the
    form of the direct host's refusal, which no source describes.
  - **Still open:** one address of each family was tried; a refusal of every other address rests
    on the same mechanism, not on a probe. Each later migration deploy allows the deployer's
    address for the push and removes it afterward (the procedure above), so the database accepts
    that one address while the deploy runs.

### Calling a server function directly

F-5 to F-7 call TanStack Start server functions over HTTP, without the UI. The client bundle holds,
for each function, the stub that builds the call: `POST` (or `GET`) to `/_serverFn/<function id>`
with the header `x-tsr-serverFn: true` and the input serialized with seroval, the library the stub
uses. Any visitor can read the function IDs from the bundle. The CSRF middleware installed in
`src/start.ts` answers `403` when a request carries none of `Sec-Fetch-Site`, `Origin` and `Referer`,
and accepts it when `Origin` is the app's own origin
([`createCsrfMiddleware.ts`](https://app.unpkg.com/@tanstack/start-client-core@1.170.35/files/src/createCsrfMiddleware.ts),
the version in the lockfile). That protects signed-in browsers from
cross-site requests; a script sets `Origin` itself, so it is not access control. Observed on the
local app:

```text
getBookingPage, no Origin header           -> 403 Forbidden
getBookingPage, Sec-Fetch-Site: cross-site -> 403 Forbidden
getBookingPage, Origin: http://localhost:8080 -> 200, the studio's public page
```

The proofs below use this helper (run with `bun` from the repository root, the app on `bun run dev`).
On the development server the function ID is the base64url of the JSON shown, as the dev stub
`createClientRpc("<id>")` in `/src/lib/<file>` shows; the request and the response are seroval
cross-JSON, as in the stub (`serverFnFetcher.js`).

```ts
import { toJSONAsync, fromCrossJSON } from "seroval";

const APP = "http://localhost:8080";
const fnId = (file: string, fn: string) =>
  Buffer.from(
    JSON.stringify({
      file: `/src/lib/${file}?tss-serverfn-split`,
      export: `${fn}_createServerFn_handler`,
    }),
  ).toString("base64url");

export async function call(
  file: string,
  fn: string,
  method: "GET" | "POST",
  data: unknown,
  headers: Record<string, string> = {},
) {
  const payload = JSON.stringify(await toJSONAsync({ data }));
  const query = method === "GET" ? `?payload=${encodeURIComponent(payload)}` : "";
  const res = await fetch(`${APP}/_serverFn/${fnId(file, fn)}${query}`, {
    method,
    body: method === "POST" ? payload : undefined,
    headers: {
      "x-tsr-serverFn": "true",
      "content-type": "application/json",
      Origin: APP,
      ...headers,
    },
  });
  return { status: res.status, text: await res.text() };
}

// A result decodes with plain seroval; a thrown error ("Unauthorized: …") needs the framework's
// plugin, so read its message in the raw text instead.
export const decode = (text: string) => fromCrossJSON(JSON.parse(text), { refs: new Map() });

// e.g. decode((await call("booking.functions.ts", "getBookingPage", "GET", { slug: "studio-a" })).text)
```

Users are signed up with `POST $API/auth/v1/signup` and the publishable key; e-mails sent by the
local stack are read in its Mailpit (`http://127.0.0.1:54324`).

### F-5: Any signed-up user can lock any e-mail address into their studio

- **Where:** server function `inviteTrainer`
  ([`src/lib/team.functions.ts`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/lib/team.functions.ts)),
  together with `studio_members.user_id` being `UNIQUE` and the trigger `block_member_studio`, which
  stops a member from creating a studio.
- **Problem:** the function checks only that the caller owns a studio, then calls
  `auth.admin.inviteUserByEmail` with the secret key for whatever address it receives, and inserts that
  new user as a trainer of the caller's studio at once, before the person accepts anything. The
  Supabase Auth server creates the user when the invite is sent
  ([`invite.go`, Auth v2.199.0](https://github.com/supabase/auth/blob/v2.199.0/internal/api/invite.go)).
  Nothing asks the owner of the address whether they want to join.
- **Who can do it:** any signed-up user, since signing up lets a user create their own studio. The
  app's own Team page is enough; no tooling is needed.
- **Impact:** the address is bound to the inviter's studio and its real owner cannot undo it.
  - Clicking the invite link signs them in as a trainer of the inviter's studio.
  - They cannot leave: the delete answers `200` and removes nothing.
  - They cannot create their own studio ("You already belong to a studio").
  - No other studio can invite them ("This email already has an account"). Signing up again
    answered `422` on the local stack, where e-mail confirmation is off (see the notes).
  - Within the app, only the inviter can release them, by removing the membership.
  - The same message also tells the inviter which addresses already have an account.
  - Each invite is an e-mail the platform sends in the app's name to an address the inviter chose.
- **On the hosted project** (settings observed after the restore; the hosted Auth server was not
  called, so this comes from its source, [Auth v2.199.0](https://github.com/supabase/auth/tree/v2.199.0)):
  - **Today, an invite to an address outside the project's team fails.** The built-in e-mail service
    "will refuse to deliver messages to addresses that are not part of the project's team"
    ([custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)), and the invite runs in one
    database transaction with the e-mail (`invite.go`, `mail.go`), so the user is not created and
    `inviteTrainer` answers "The invitation couldn't be sent". The finding is reachable on the hosted
    project once custom SMTP is configured, which the checklist asks for before launch ([O-5](#observations)).
  - **"Confirm email" is on**, so signing up with an invited address that has not accepted yet sends
    a confirmation e-mail and does not change the account ("do not update the user because we can't
    be sure of their claimed identity", `signup.go`); confirming it signs in the same account, which
    is still the inviter's trainer (reviewer's reading of the code, not run). An address that already
    accepted gets `200` with no e-mail instead of `422`, since the server does not reveal that the
    account exists (`obfuscatedSignupUser`, `signup.go`). Either way the address stays bound to
    the inviter's studio.
  - **Volume:** invites count against the project's Auth e-mail limit (`sendInvite` goes through the
    same limiter as every Auth e-mail), today 2 per hour with the built-in service and configurable
    with custom SMTP ([rate limits](https://supabase.com/docs/guides/auth/rate-limits)). Unlike sign-up
    confirmations and password resets, invites are not held to one e-mail per address per 60
    seconds (`mail.go`).
- **Proof** (local stack, freshly seeded; `MALLORY_TOKEN` is the access token of a user who just
  signed up and created the studio "Mallory Studio"):

  ```text
  inviteTrainer {"email":"victim@example.test","name":"Victim","redirectTo":"https://attacker.example/x"}
    Authorization: Bearer $MALLORY_TOKEN, Origin: http://localhost:8080
  -> {"result":{"ok":true}}

  e-mail to victim@example.test, subject "You've been invited"
  link: /auth/v1/verify?token=<redacted>&type=invite&redirect_to=http://127.0.0.1:3000
  following it -> 303 to http://127.0.0.1:3000#access_token=<redacted>&...&type=invite

  as the victim, with that session:
  GET  /rest/v1/studios?select=name                -> [{"name":"Mallory Studio"}]
  POST /rest/v1/studios {"owner_id":<victim>,...}  -> 400 P0001 "You already belong to a studio"
  DELETE /rest/v1/studio_members?user_id=eq.<victim> -> 200 []
  POST /auth/v1/signup victim@example.test         -> 422

  inviteTrainer {"email":"owner.b@example.com",...} as Mallory
  -> {"ok":false,"error":"This email already has an account, so it can't be invited."}
  ```

  Database state afterwards:

  ```sql
  select m.role, s.name from studio_members m join studios s on s.id = m.studio_id
  where m.email = 'victim@example.test';
  -- 1 row: trainer | Mallory Studio (also after the victim's delete)
  ```

- **Severity: High.** Likelihood 6.0, high (5, 4, 7, 6, 7, 5, 6, 8): it is the normal invite form,
  and the builder's own scanner lists it ("Any signed-in studio owner can invite anyone by email",
  [GENERATION.md](GENERATION.md)); impact 4.25, medium (2, 3, 5, 7): one person per invite loses the
  use of the app, and the inviter reads whatever that person later records as a trainer.
- **Fix (direction):** do not bind a membership until the invited person accepts it, and do not create
  accounts for arbitrary addresses on someone else's behalf, for example a pending invitation the
  invitee accepts after signing in, with the owner able to cancel it and the invitee able to decline.
  Chosen and tested in the fix phase.
- **Status: fixed** ([#45](https://github.com/brunoccalmeida/supabase-app-hardening/issues/45)).
  - **Pending invitation:** `inviteTrainer` records a row in `public.studio_invitations` and binds
    no membership ([migration](../supabase/migrations/20261128233046_studio_invitations.sql)). The
    studio's owner sees and cancels its invitations through RLS; no one else reads the table
    through the Data API.
  - **Accept or decline:** the invitee, signed in, finds the invitation on the setup page.
    Server functions match it to the user's address only once Auth has confirmed it
    (`auth.users.email_confirmed_at`), since Supabase documents the access token's e-mail claim
    only as "User's email address" ([JWT fields](https://supabase.com/docs/guides/auth/jwt-fields)),
    not as verified, and `user_metadata` is editable by the user
    ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). Accepting
    turns the invitation into a trainer membership in one transaction
    (`public.accept_studio_invitation`, which only `service_role` can run).
  - **Same answer when the e-mail goes out:** an address that already has an account gets the
    invitation without an e-mail, since Auth refuses to invite it (`email_exists`), and the form
    answers as for a new address whose invite was sent. Inviting the same address again sends the
    e-mail again. Another studio can invite the same address.
  - **Proof:** [`f5-pending-invitation.test.ts`](../tests/isolation/f5-pending-invitation.test.ts)
    in the `rls-gates` CI job (no membership before accepting, accept, decline, the invitee still
    free to create a studio, the invitation recorded for an existing account, a repeated invite
    sent again, and that no other user, owner, trainer or anonymous visitor can read or answer the
    invitation), and the confirmed-e-mail check in
    [`invitation.server.test.ts`](../src/lib/invitation.server.test.ts), since the local stack
    gives an unconfirmed user no session.
  - **Still open (reviewer's judgment, accepted):** a new address still gets an account created
    by the invite, as Supabase's invite e-mail requires. It no longer binds the address: the
    account is unconfirmed until its link is followed, and the owner of the address can still
    take it over by signing up, resetting the password or signing in with a link; Auth confirms
    the address, and a reset or a link sign-in drops any password set before confirmation
    ([Auth v2.199.0](https://github.com/supabase/auth/tree/v2.199.0), `signup.go`, `recover.go`,
    `magic_link.go`). Each invite is still an e-mail sent in the app's name to an address the
    inviter chose, within the project's Auth e-mail limit. Invitations do not expire; the owner
    cancels them.
  - **Still open, account enumeration when sending fails:** when the invite e-mail cannot be sent,
    the form answers with an error for a new address and with success for an existing account, so
    it still tells the inviter who is signed up. That happens on the hosted project today, where
    the built-in e-mail service refuses addresses outside the project's team (see "On the hosted
    project" above), and with custom SMTP once the project's Auth e-mail limit is used up. Answering
    success on a failed send would hide the failure from the owner, so the error stays (reviewer's
    judgment).
  - **Still open, a trainer cannot leave:** the fix covers joining, not leaving. The only delete
    policy on `studio_members` is still the generated "Owners remove trainers", which no later
    migration changes, so a trainer who accepted an invitation cannot remove their own membership
    (read from the policy; the delete that removes nothing, under "Problem" above, was run on
    the app as generated and not again after the fix).

### F-6: A public booking is filed under an existing client by e-mail alone

- **Where:** server function `createBooking`
  ([`src/lib/booking.functions.ts`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/lib/booking.functions.ts)),
  which writes with the secret key, so no RLS policy applies to it.
- **Problem:** the booking form asks for name, e-mail and phone. If the studio already has a client
  with that e-mail (compared case-insensitively), the appointment is attached to that client, and the
  name and phone typed in the form are dropped. Nothing proves that the visitor owns the address.
- **Who can do it:** any visitor, with no account, who knows the e-mail of one of the studio's
  clients. That includes a trainer of the studio using the public form without signing in.
- **Impact:** appointments appear in the studio's calendar under a real client's name and contact
  details, booked by someone else, with nothing kept about who booked. The visitor learns nothing
  back: the answer is the same `{"ok":true}` whether or not the client existed. The appointment
  also opens the client's record to the trainer the visitor picks: the policy
  `Trainers view their clients` lets a trainer read every client with whom
  `public.trainer_has_client` finds an appointment of theirs
  ([migration](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/supabase/migrations/20261127234348_98192bb2-07c6-4895-a2ec-36b0e7056b43.sql)),
  and the record holds the client's e-mail, phone and the notes the studio's form labels
  "injuries, health conditions". A trainer who books this way under a client's e-mail reads the
  record of a client they do not train. This part was found in the fix phase
  ([#59](https://github.com/brunoccalmeida/supabase-app-hardening/issues/59)). The builder's
  scanner lists it twice ("Anyone can book sessions under another client's profile", "Anyone can book
  under another customer's record", [GENERATION.md](GENERATION.md)).
- **Proof** (local stack, freshly seeded; studio A's client Casey is `casey.a@example.com`,
  phone `555-0101`):

  ```text
  createBooking {"slug":"studio-a","serviceId":"a0000000-0000-4000-8000-0000000005a1",
                 "trainerId":"a0000000-0000-4000-8000-0000000000a2",
                 "date":"2026-12-01","startsAt":"2026-12-01T06:00:00.000Z",
                 "name":"Not Casey","email":"CASEY.A@example.com","phone":"555-9999"}
    no session, Origin: http://localhost:8080
  -> {"result":{"ok":true}}
  ```

  ```sql
  select a.client_id, c.name, c.phone, a.notes from appointments a
  join clients c on c.id = a.client_id where a.starts_at = '2026-12-01T06:00:00Z';
  -- a0000000-0000-4000-8000-000000000ca1 | Casey Client | 555-0101 | Booked online
  select count(*) from clients where name = 'Not Casey';
  -- 0
  ```

  Trainer A reading the record of Jordan, owner A's client, before and after an anonymous booking
  with Jordan's e-mail and trainer A
  ([`f6-booking-existing-client.test.ts`](../tests/isolation/f6-booking-existing-client.test.ts),
  run as a regular test before the fix):

  ```text
  bun run test:isolation tests/isolation/f6-booking-existing-client.test.ts
  × an anonymous booking with an existing client's e-mail does not let the booked trainer read that client
  AssertionError: expected [ { …(2) } ] to deeply equal []
  ```

  Before the booking the same read returned no rows; after it, trainer A received Jordan's row.

- **Severity: Medium.** Likelihood 5.9, medium (3, 4, 9, 9, 3, 5, 6, 8); impact 4.75, medium
  (6, 3, 1, 9): the booking is anonymous, so it cannot be traced to anyone, and each booking
  discloses one client's record, health notes included, to one trainer of the same studio. Rated
  again in the fix phase, when the disclosure was found (impact before: 3.25, with confidentiality
  0); the level did not change. The factor scores are the reviewer's judgment.
- **Fix (direction):** do not let an unauthenticated form write into an existing client record:
  keep online bookings as a separate, unconfirmed record that the studio reviews, or confirm the
  address before attaching it. Chosen and tested in the fix phase.
- **Status: fixed** ([#59](https://github.com/brunoccalmeida/supabase-app-hardening/issues/59)).
  - **Own record:** `createBooking` no longer looks up a client by e-mail; every online booking
    creates a new client record with the name, e-mail and phone typed in the form, so the chosen
    trainer reads only what the visitor typed. If the appointment insert then fails (the slot was
    just taken), the record is deleted with it.
  - **Marked for review:** the new column `clients.source` is `online` for those records and
    `staff` for every other
    ([migration](../supabase/migrations/20261129180000_clients_source.sql)); the client list and
    the calendar's client picker show "Booked online, e-mail not confirmed" next to them, so the
    studio can tell a visitor's record from its own.
  - **Why this fix:** an address that nobody confirmed is not enough to link records. Supabase
    Auth: "Linking an identity to a user with an unverified email address could lead to
    pre-account takeover attacks" ([identities](https://supabase.com/docs/guides/auth/identities));
    OWASP: "Do not automatically link accounts solely because their `email` … match"
    ([Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html),
    "Secure Federated Account Linking"). Judgment: both sources are about login accounts; a client record without login is the same
    case by analogy. Confirming the address by e-mail before attaching was not chosen, because
    it needs custom SMTP (O-5).
  - **Proof:** [`f6-booking-existing-client.test.ts`](../tests/isolation/f6-booking-existing-client.test.ts)
    (the booking gets its own record marked `online`; the trainer still cannot read the existing
    client) and the orphan check in
    [`f7-concurrent-double-booking.test.ts`](../tests/isolation/f7-concurrent-double-booking.test.ts),
    in the `rls-gates` CI job.
  - **Merge** ([#75](https://github.com/brunoccalmeida/supabase-app-hardening/issues/75)): an
    own record per booking means one person can have two. The owner merges an online record into
    an existing staff-created client of the same studio from the client list: the function
    `public.merge_online_client` moves the appointments and deletes the online record in one
    transaction
    ([migration](../supabase/migrations/20261208120000_merge_online_client.sql)). It is
    `SECURITY INVOKER`, so the RLS policies decide who can run it, as when the owner does both
    steps one at a time; a trainer, another studio's owner and an anonymous visitor are refused.
    Nothing confirms that the two records are the same person: the owner checks.
    Proof: [`online-client-merge.test.ts`](../tests/isolation/online-client-merge.test.ts) in the
    `rls-gates` CI job (the database state after each call) and the E2E journey
    [`merge-online-client.spec.ts`](../tests/e2e/merge-online-client.spec.ts).
  - **Still open:** the merge is not yet applied to the hosted project, which is paused; it goes
    with the next `supabase db push`. A booking still takes the slot before anyone confirms the
    e-mail (F-8).

### F-7: Concurrent public bookings can double-book a trainer

- **Where:** `createBooking` and `freeSlots`
  ([`src/lib/booking.server.ts`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/lib/booking.server.ts)).
- **Problem:** the function reads the trainer's free slots, then inserts the appointment. Between
  the two, another request can take the same slot. No database constraint forbids two active
  appointments of one trainer at the same time.
- **Who can do it:** any visitor, by sending requests at the same moment. Two real visitors can also
  trigger it by chance.
- **Impact:** overlapping appointments for one trainer; the calendar shows them and the studio has
  to cancel one. Bookings in volume: [F-8](#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar).
- **Proof** (local stack): five `createBooking` calls for the same trainer and slot
  (`2026-12-01T20:00:00Z`), sent in parallel with five different e-mails.

  ```text
  results: ok true, false, false, true, true
  ```

  ```sql
  select count(*) from appointments
  where starts_at = '2026-12-01T20:00:00Z' and trainer_id = 'a0000000-0000-4000-8000-0000000000a2'
    and status <> 'cancelled';
  -- 3
  ```

- **Severity: Low.** Likelihood 5.0, medium (6, 1, 9, 9, 3, 3, 1, 8); impact 2.75, low (0, 1, 1, 9).
- **Fix (direction):** let the database refuse the overlap, for example an exclusion constraint on
  the trainer and the appointment's time range for active appointments, and turn its error into "that
  time was just taken". Chosen and tested in the fix phase.
- **Status: fixed** ([#47](https://github.com/brunoccalmeida/supabase-app-hardening/issues/47)).
  A new migration adds the exclusion constraint `appointments_no_trainer_overlap`: one trainer's
  active appointments cannot overlap ([PostgreSQL 17, constraints on ranges](https://www.postgresql.org/docs/17/rangetypes.html#RANGETYPES-CONSTRAINT);
  `btree_gist` for the `=` on the trainer), whatever path the row comes from. The constraint
  alone did not pick a winner: ten bookings sent at once deadlocked on each other (`40P01`)
  until none was left (3 of 20 local runs), a case PostgreSQL's source describes for concurrent
  inserts into an exclusion constraint ([`execIndexing.c`](https://github.com/postgres/postgres/blob/REL_17_STABLE/src/backend/executor/execIndexing.c)).
  A `BEFORE INSERT OR UPDATE` trigger therefore takes a transaction-level advisory lock on the
  trainer ([advisory locks](https://www.postgresql.org/docs/17/explicit-locking.html#ADVISORY-LOCKS)),
  so each write waits for the previous one and then gets `23P01`, which `createBooking` answers
  with "that time was just taken". Proof in [`tests/isolation/f7-concurrent-double-booking.test.ts`](../tests/isolation/f7-concurrent-double-booking.test.ts):
  10 parallel bookings for one slot leave exactly one active appointment, and the other nine
  get that message (25 local runs in a row).
  The constraint also refuses an overlapping appointment saved from the staff calendar, which
  maps the same `23P01` to "This trainer already has an appointment at that time" instead of
  PostgreSQL's text with the constraint name ([#48](https://github.com/brunoccalmeida/supabase-app-hardening/issues/48)).
  Proof in [`tests/e2e/appointment.spec.ts`](../tests/e2e/appointment.spec.ts): the owner saves a
  new appointment over a taken time, or turns a cancelled one back to booked in it, and reads
  that message; no row is added and the cancelled one stays cancelled.

### F-8: One anonymous visitor can fill a studio's whole online calendar

- **Where:** server functions `getFreeSlots` and `createBooking`
  ([`src/lib/booking.functions.ts`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/lib/booking.functions.ts)).
- **Problem:** nothing limits how many bookings a visitor makes. There is no sign-in, CAPTCHA, rate
  limit, cap per e-mail or per visitor, or confirmation step; each booking with a new e-mail also
  creates a client record. The builder said so itself: "No spam protection: there's nothing yet to
  stop someone filling the page with fake bookings" ([GENERATION.md](GENERATION.md)). The platform does not cover this path: Supabase's Auth rate limits
  apply to the Auth endpoints ([rate limits](https://supabase.com/docs/guides/auth/rate-limits)),
  CAPTCHA protects Auth forms ([CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha)), and
  these functions write with the secret key, not through Auth. No documented platform rate limit on
  secret-key requests was found ([limitations](#limitations)).
- **Who can do it:** any visitor, with no account, from one machine; the script only repeats the
  booking page's own two calls.
- **Impact:** the studio's public calendar is full for the whole booking window (today plus 60
  days), so real clients cannot book online, and the window refills as each new day opens. The
  calendar and the client list fill with records that look like real ones; the only mark is the note
  "Booked online", which real online bookings also carry, and nothing records who made them. With
  e-mails of existing clients, the fake bookings land on their records instead ([F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone)).
- **Proof** (local stack, freshly seeded; studio A, 2 trainers, opening hours Monday to Saturday).
  The script asks `getFreeSlots` for each trainer and each day of the window and calls
  `createBooking` for every slot returned, one request at a time, each with a new e-mail
  `fake<n>@example.test` (helper from [Calling a server function directly](#calling-a-server-function-directly)):

  ```ts
  const F = "booking.functions.ts";
  const page = decode((await call(F, "getBookingPage", "GET", { slug: "studio-a" })).text).result;
  const service = page.services[0];
  let n = 0;
  for (const trainer of page.trainers) {
    for (let d = 0; d < 61; d++) {
      const date = new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
      const q = { slug: "studio-a", serviceId: service.id, trainerId: trainer.id, date };
      const slots: string[] = decode((await call(F, "getFreeSlots", "GET", q)).text).result;
      for (const startsAt of slots) {
        n++;
        await call(F, "createBooking", "POST", {
          ...q, startsAt, name: `Fake ${n}`, email: `fake${n}@example.test`, phone: "555-0000",
        });
      }
    }
  }
  ```

  ```text
  studio Alder Street Studio, service Intro session (30 min), trainers 2
  bookings ok 2735, refused 0, in 56.8 s (48.1/s)
  second run, same window: bookings ok 0 (no free slot left)
  ```

  Database state afterwards:

  ```sql
  select count(*) from appointments
  where studio_id = 'a0000000-0000-4000-8000-000000000001' and notes = 'Booked online';
  -- 2735, from 2026-11-30 to 2027-01-27, both trainers
  select count(*) from clients
  where studio_id = 'a0000000-0000-4000-8000-000000000001' and email like 'fake%@example.test';
  -- 2735
  select count(*) from appointments
  where studio_id <> 'a0000000-0000-4000-8000-000000000001' and notes = 'Booked online';
  -- 0: studio B untouched
  ```

- **Severity: High.** Likelihood 6.6, high (3, 4, 9, 9, 7, 7, 6, 8): no account and a short script,
  or a person with patience, and the builder states the gap; impact 5.25, medium (0, 5, 7, 9): one
  studio's online booking is unusable until it removes thousands of records by hand, and nothing
  traces the bookings to anyone.
- **Fix (direction):** treat an online booking as an unconfirmed request until its e-mail is
  confirmed (a change the F-6 fix did not make), cap open requests per e-mail and per studio, and put a bot
  check and a rate limit in front of `createBooking` on the server. Chosen and tested in the fix phase.
- **Status: mitigated** ([#44](https://github.com/brunoccalmeida/supabase-app-hardening/issues/44)).
  Two of the three layers that OWASP ([API6:2023](https://api-security.owasp.org/editions/2023/en/0xa6-unrestricted-access-to-sensitive-business-flows))
  and Cloudflare's [guide for public forms](https://developers.cloudflare.com/use-cases/solutions/protect-sensitive-forms-fraud-abuse/)
  describe are in place:
  - **Bot check:** the booking form carries a Cloudflare Turnstile token, and `createBooking`
    refuses a booking unless Siteverify validates it; an unreachable Siteverify refuses too.
  - **Rate limit:** at most 5 booking attempts per visitor in a rolling hour, a visitor being an
    IPv4 address or the /64 of an IPv6 address (one IPv6 host gets a whole /64), counted in Postgres
    (`private.booking_attempts`, outside the Data API) by `public.claim_booking_attempt`, which
    only `service_role` can run. Each attempt deletes every recorded attempt older than an hour, so
    an IP address stays only until the next attempt after its hour.
  - **Proof:** [`f8-anonymous-booking-burst.test.ts`](../tests/isolation/f8-anonymous-booking-burst.test.ts)
    (the report's burst stops at 5 of 30 slots; another visitor still books) and
    [`f8-booking-bot-check.test.ts`](../tests/isolation/f8-booking-bot-check.test.ts) in the
    `rls-gates` CI job; the rejected-token path in
    [`booking-guard.server.test.ts`](../src/lib/booking-guard.server.test.ts), since Cloudflare's
    always-pass test secret accepted any token when tried.
  - **Still open:** a booking still takes the slot before anyone confirms the e-mail (the third
    layer, after custom SMTP, O-5; the F-6 fix does not confirm addresses). An attacker with many IPv4 addresses or IPv6 /64s who
    solves the challenges gets 5 bookings per address and hour; one IPv6 customer often holds
    many /64s, since a site may get a /56 or a /48 ([RFC 6177](https://www.rfc-editor.org/rfc/rfc6177)). Visitors who share one address (an office, a
    mobile carrier) share its limit; Cloudflare advises against IP keys for that reason
    ([rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)),
    but an anonymous form has no other key the visitor does not choose. The client IP comes from
    `CF-Connecting-IP`; no Cloudflare page found states that a client cannot set that header on a
    request that reaches a Worker, so the limit's strength in production rests on that.

### F-9: The password policy accepts six-character passwords

- **Where:** hosted project, Authentication → Sign In / Providers → Email: minimum password length
  6, no character requirements, "Prevent use of leaked passwords" off (observed after the restore).
  The app's own forms ask for the same minimum (`minLength={6}` in
  [`src/routes/auth.tsx`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/routes/auth.tsx)
  and [`src/routes/set-password.tsx`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/routes/set-password.tsx)).
- **Recommendation it misses:** "Set a large minimum password length. Anything less than 8 characters
  is not recommended", require digits, lowercase and uppercase letters, and symbols, and "Prevent the
  use of leaked passwords" ([password security](https://supabase.com/docs/guides/auth/password-security)).
  Leaked password protection "is available on the Pro Plan and above"; the project is on Free.
- **Who can do it:** anyone guessing a studio owner's or trainer's password at the sign-in form. The
  Auth rate limits are per IP address (dashboard: 30 sign-up and sign-in requests per 5 minutes), so
  they slow guessing from one address, not from many; CAPTCHA is off.
- **Impact:** an owner account opens the studio's whole client list (names, e-mails, phones) and its
  calendar; a trainer account opens that trainer's clients and appointments.
- **Proof:** the settings above, read in the dashboard. No password was guessed against the hosted
  project, and the local stack's password settings are ours, so they are not evidence.
- **Severity: Medium.** Likelihood 5.25, medium (5, 4, 4, 9, 3, 3, 6, 8): it needs a weak password
  and many addresses to beat the per-IP limit; impact 5.25, medium (6, 5, 3, 7).
- **Fix (direction):** raise the minimum length to at least 8 with character requirements, in the
  dashboard and in both forms; turn on leaked password protection if the plan allows it, and consider
  CAPTCHA on sign-up and sign-in ([CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha)).
- **Status: fixed, applied to the hosted project**
  ([#58](https://github.com/brunoccalmeida/supabase-app-hardening/issues/58),
  [#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)).
  - **The change:** [`supabase/config.jsonc`](../supabase/config.jsonc) sets a minimum length of
    15 and no character requirements. The sign-up and set-password forms ask for the same minimum,
    with a passphrase hint; sign-in asks for none, so a user with an older, shorter password can
    still sign in.
  - **Why 15 with no character rules, not the direction above:** the direction followed Supabase's
    guide, which recommends requiring "digits, lowercase and uppercase letters, and symbols". The
    current standards say otherwise for a password that is the only factor, as here (the app has
    no MFA):
    - [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) (final, July 2025): passwords "used as a single-factor
      authentication mechanism" must be "a minimum of 15 characters in length", and "Verifiers and
      CSPs SHALL NOT impose other composition rules".
    - [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x15-V6-Authentication.md), 6.2.5: "passwords of any composition can be used"; 6.2.1 recommends
      15 characters.
    - The [UK NCSC](https://www.ncsc.gov.uk/collection/passwords/updating-your-approach) does
      "not recommend the use of complexity requirements".
  - **Proof:** [`f9-password-policy.test.ts`](../tests/isolation/f9-password-policy.test.ts). The
    local Auth server applies these settings, so the test runs against it: a 14-character password
    is refused with `weak_password` on sign-up and on a signed-in password change, with no user
    created and the old password still working; 15 lowercase letters are accepted.
  - **On the hosted project (2026-11-30):** minimum length 15 set in the dashboard, password
    requirements left empty, not a `supabase config push` of this file (see
    [hosted project state](#hosted-project-state)). `supabase config diff` then showed no difference
    in `auth.minimum_password_length`. A sign-up with a 14-character password through the Data
    API answered `422` `weak_password`, "Password should be at least 15 characters."
  - **Still open:**
    - **No leaked-password check:** both standards require a check against common or breached
      passwords, and leaked password protection "is available on the Pro Plan and above"
      ([password security](https://supabase.com/docs/guides/auth/password-security)); the project
      is on Free. Until it moves to Pro, a long but common password is accepted.
    - **Existing short passwords keep working:** Supabase lets "Existing users … still sign in"
      with a password below the new policy. Locally, such a sign-in returned a session together
      with `weak_password` (`reasons: ["length"]`); supabase-js treats it as a success
      (`data.weakPassword`, no error), and the app does not ask the user to change the password.
      The hosted project had no accounts when the policy was applied.
    - **CAPTCHA only in the local stack:** [`supabase/config.jsonc`](../supabase/config.jsonc)
      turns on CAPTCHA with Cloudflare Turnstile ([#72](https://github.com/brunoccalmeida/supabase-app-hardening/issues/72)), and the sign-in page sends
      the token on sign-up and sign-in. [`f9-auth-captcha.test.ts`](../tests/isolation/f9-auth-captcha.test.ts)
      proves it against the local Auth server: a sign-up or sign-in without a token is refused
      with `captcha_failed`, with no user created and no session handed out. It is not applied
      to the hosted project: it needs a Turnstile widget with keys of its own for the app's
      public origin, which comes with the deployment in [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87), and no source found says
      the Free plan includes CAPTCHA. Until then, guessing against the hosted project is
      slowed only by the per-IP rate limits.

### F-10: The app sends no security response headers

- **Where:** every response of the production build: server-rendered pages (`/auth`,
  `/book/<slug>`, the 404 page) and static assets under `/assets/`. The app as generated sets no
  response header in code and ships no `_headers` file
  ([`generated-baseline`](https://github.com/brunoccalmeida/supabase-app-hardening/tree/generated-baseline):
  `git grep` for `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`,
  `Referrer-Policy` and `http-equiv` in `src/` finds nothing). The `_headers` file the build writes
  sets only `cache-control` on `/assets/*`.
- **Recommendation it misses:** [OWASP ASVS 5.0, V3](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x12-V3-Web-Frontend-Security.md),
  level 2: a Content-Security-Policy (3.4.3), `X-Content-Type-Options: nosniff` on every response
  (3.4.4), a referrer policy (3.4.5), and the CSP `frame-ancestors` directive on every response
  (3.4.6).
- **Who can do it:** anyone who can get a signed-in owner or trainer to open a page they control.
  Without `frame-ancestors` or `X-Frame-Options`, that page can load the app in a hidden frame and
  steer the user's clicks (clickjacking). Judgment: every change in the calendar takes several
  clicks in a dialog, and no one-click destructive action was found, which makes this hard to pull
  off.
- **Impact:** no defence in depth. Judgment: a CSP would not fix a cross-site scripting flaw, but it
  would limit what one could do; none was found, and the front end had no manual review
  ([Limitations](#limitations)). A referrer policy changes little today, since browsers default to
  `strict-origin-when-cross-origin`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy)),
  which sends only the origin to other sites.
- **Proof:** the passive ZAP scan of the production build, served on the CI runner by
  `wrangler dev --local` ([#122](https://github.com/brunoccalmeida/supabase-app-hardening/issues/122);
  run 48676474478, report artifact `zap-report`). It raised "Content Security Policy (CSP) Header
  Not Set" (10038) and "Missing Anti-clickjacking Header" (10020) on `/auth` and
  `/book/studio-a`, and "X-Content-Type-Options Header Missing" (10021) on the JS and CSS assets.
  ZAP's [alert list](https://www.zaproxy.org/docs/alerts/) has no core passive rule for a missing
  `Referrer-Policy`. The job's "Serve the build" step prints the response headers before the scan (run
  48681067980): `/auth` and `/book/studio-a` sent only `Content-Type`, and an asset only
  `Content-Type`, `Content-Length`, `ETag` and cache headers. The CI job `dast` kept these three alerts at Info until the fix and fails on any
  other alert of Low risk or above ([`.github/zap/af-plan.yaml`](../.github/zap/af-plan.yaml)).
- **Severity: Low.** Likelihood 5.63, medium (5, 2, 4, 9, 9, 2, 6, 8); impact 2.00, low (1, 3, 1, 3).
  Impact drives the level: a missing header exposes no data by itself (confidentiality 1), and
  the attack it allows needs a signed-in victim and several steered clicks (ease of exploit 2),
  although any scanner reports it (ease of discovery 9), anyone can try (size 9) and the app logs
  nothing about being framed (intrusion detection 8). The factor scores are the reviewer's judgment.
- **Fix (direction):** set the headers on every response of the Worker: a CSP with
  `frame-ancestors 'none'`, `object-src 'none'` and `base-uri 'none'`, and sources allowed for what
  the app loads (its own origin, the Supabase API, Cloudflare Turnstile's
  `challenges.cloudflare.com` and Google Fonts); plus `X-Content-Type-Options: nosniff` and a
  `Referrer-Policy`. `_headers` rules "don't apply to responses your Worker code generates"
  ([Workers static assets, headers](https://developers.cloudflare.com/workers/static-assets/headers/)),
  so the fix needs both: `_headers` for `/assets/*` and the server entry
  ([`src/server.ts`](../src/server.ts)) for the rendered pages. What depends on it: the inline
  scripts TanStack Start writes into each page (router state, scroll restoration) need a nonce or
  hash. The Turnstile widget and the Google Fonts stylesheet need their origins allowed. The
  booking page is not meant to be embedded in another site (Judgment: nothing in the app or the
  builder's brief says it is), so `frame-ancestors 'none'` breaks no feature. Remove the three
  alert filters in the fixing PR, so the scan then requires the headers.
- **Status: fixed** ([#154](https://github.com/brunoccalmeida/supabase-app-hardening/issues/154)).
  - **The change:** [`src/server.ts`](../src/server.ts) sets the headers on every response the
    Worker generates, error pages included
    ([`src/lib/security-headers.ts`](../src/lib/security-headers.ts)): the CSP of the direction
    above, `nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`, the value the
    [OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
    recommends. Static assets get `nosniff` and a CSP that allows nothing from
    [`public/_headers`](../public/_headers). The three alert filters are gone, so the scan
    now fails if a page loses its CSP or framing protection, or an asset its `nosniff`; before the
    scan, the same job checks `nosniff` and `frame-ancestors` on both pages and one asset. The
    referrer policy is checked by the browser test only.
  - **Scripts and styles:** both directives use a nonce generated for each response, with neither
    `'unsafe-inline'` nor `'unsafe-eval'`. One library, sonner (the toast messages), cannot take a
    nonce, so its stylesheet is allowed by hash; an upgrade that changes it fails the test.
  - **Test:** [`f10-security-headers.spec.ts`](../tests/e2e/f10-security-headers.spec.ts), in a
    browser: the headers on a public page, the booking page and a 404; a page on another origin
    cannot frame the app; an inline script without the nonce does not run; and the policy blocks
    nothing on the public pages, at sign-in or on five signed-in pages. CI runs it on the
    development server; it also passed once, by hand, against the production build served by
    `wrangler dev --local`.
  - **Error page:** its style carries the nonce and its inline click handler became a link;
    [`server.test.ts`](../src/server.test.ts) checks each path that returns it.
  - **Side effect:** the builder's editor shows the app in a frame, so its preview is expected
    (not tested) to stop showing a version with this fix. Judgment: accepted, because allowing the
    builder's origins would let a third party frame the app in production.
  - **Still open, the hosting edge:** nothing was tested on the builder's hosting: whether it adds
    headers of its own, passes these on, or applies the `_headers` file, which is a Cloudflare
    format. It is a third party's platform, outside this review.
  - **Still open, the scan's reach:** the scan is unauthenticated and crawls `/auth` and the public
    booking page only. In CI, the signed-in pages are checked by the browser test on the
    development server, not on the production build.

## Observations

Not findings: no risk was shown, but each goes beyond what is needed.

- **O-1: `TRUNCATE`, `REFERENCES`, `TRIGGER` and `MAINTAIN` granted to `anon` and `authenticated` on
  every table.** They come from the platform's default privileges. `TRUNCATE` is not subject to
  RLS ([PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)), but "The Data API
  doesn't use these privileges, but SQL that runs as `anon` or `authenticated` can, such as a
  database function" ([hardening the Data API](https://supabase.com/docs/guides/api/hardening-data-api)).
  No function in the project runs `TRUNCATE`. Revoking them follows the same page's advice to grant
  "the minimum privileges each role needs".
  **Status: fixed**
  ([#63](https://github.com/brunoccalmeida/supabase-app-hardening/issues/63)). A migration revokes
  the four privileges from `anon` and `authenticated` on every relation in `public`, and from the
  default privileges of `postgres`, the role the migrations run as, so new tables do not get them
  either ([`20261129210000_revoke_unused_table_privileges.sql`](../supabase/migrations/20261129210000_revoke_unused_table_privileges.sql)).
  The pgTAP test [`o1_table_privileges.test.sql`](../supabase/tests/database/o1_table_privileges.test.sql)
  reads the catalog of the local stack in CI. On the hosted project
  ([#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)): the revoke on default
  privileges only removes a per-schema entry (PostgreSQL 17,
  [ALTER DEFAULT PRIVILEGES](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html)),
  and `pg_default_acl` there holds a per-schema entry of `postgres` for tables in `public` and no
  global one. Before the push it read `anon=Dxtm` and `authenticated=Dxtm`; after,
  `{postgres=arwdDxtm/postgres,service_role=Dxtm/postgres}`. No `anon` or `authenticated` grant of
  the four privileges is left on any table in `public` (`information_schema.role_table_grants`).
  Still open:
  - `supabase_admin` keeps its own default privileges in `public`, which `postgres` cannot change
    ([Supabase troubleshooting](https://supabase.com/docs/guides/troubleshooting/cant-change-the-default-privileges-of-supabase_admin-in-the-public-schema)).
    They apply only to objects `supabase_admin` creates there, such as an extension enabled without
    `with schema`. The test covers every relation in `public`, whoever created it.
- **O-2: `SET search_path = public` instead of `''`.** Supabase recommends "Set search_path = '' on
  every security definer function and schema-qualify the names inside it"
  ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). Not exploitable
  here: PostgreSQL's concern is schemas "writable by untrusted users"
  ([CREATE FUNCTION](https://www.postgresql.org/docs/17/sql-createfunction.html)), and on the hosted
  database neither `anon` nor `authenticated` can create objects in `public`; every table name in
  the functions is already schema-qualified. The hosted advisor raises no search path lint.
  **Status: fixed**
  ([#64](https://github.com/brunoccalmeida/supabase-app-hardening/issues/64)). A migration sets
  `search_path = ''` on the six `SECURITY DEFINER` functions, the three RLS helpers in `private`
  and the three triggers in `public`, without changing their bodies
  ([`20261129220000_definer_empty_search_path.sql`](../supabase/migrations/20261129220000_definer_empty_search_path.sql)).
  The pgTAP test [`o2_definer_search_path.test.sql`](../supabase/tests/database/o2_definer_search_path.test.sql)
  reads the catalog of the local stack in CI, and the isolation tests, which go through the
  policies and triggers that call these functions, still pass. On the hosted project
  ([#67](https://github.com/brunoccalmeida/supabase-app-hardening/issues/67)), all six
  `SECURITY DEFINER` functions in `public` and `private` carry `search_path=""` after the push.
- **O-3: the builder committed `.env`.** It points the app at the hosted project; among its
  variables are the project ref (`SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PROJECT_ID`) and the
  publishable key (`SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY`). The repository's
  secret scan flags only the two publishable-key lines ([`.gitleaksignore`](../.gitleaksignore)), and
  those values are public by design: the publishable key is
  "Safe to expose online" ([API keys](https://supabase.com/docs/guides/api/api-keys)), and the `VITE_`
  values ship in the bundle anyway. Not a finding, since nothing secret is exposed today, but two
  things go beyond what is needed:
  - `.gitignore` ignores `*.local` but not `.env`. Supabase says of secret keys "Never put one in … source
    control" ([API keys](https://supabase.com/docs/guides/api/api-keys)), and of this file "Do NOT
    commit your `.env` into git" ([managing config](https://supabase.com/docs/guides/local-development/cli/managing-config)).
    The server code reads `SUPABASE_SERVICE_ROLE_KEY` from the environment, so a developer who adds it
    to `.env` commits it.
  - The Supabase CLI reads `.env` from the project root, and `SUPABASE_PROJECT_ID` there names the
    local containers ([migrating to CLI v3](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3)):
    on this repository the local Docker containers carry the hosted project's ref.

  **Status: fixed**
  ([#65](https://github.com/brunoccalmeida/supabase-app-hardening/issues/65)). `.env` is no longer
  tracked and `.gitignore` ignores it; local values go in `.env.local`, which was already ignored
  (README, "Run locally"), and [`env-file.test.ts`](../tests/config/env-file.test.ts) asks Git
  that the file is neither tracked nor addable by accident. On a fresh clone the CLI names the
  local containers after `supabase/config.jsonc` (`supabase_db_supabase-app-hardening`), not the
  hosted ref. Still open: the history
  up to the generated baseline still holds the file as committed, so the secret scan keeps its two
  triaged lines; nothing in it is secret, and nothing needs rotating.
- **O-4: the invite link's origin comes from the caller, and only the hosted allowlist stops a
  foreign one.** `inviteTrainer` takes `redirectTo` from the request and puts its origin in the invite
  link. Supabase Auth keeps a `redirect_to` only if it matches the project's Redirect URLs; otherwise
  it uses the Site URL, without an error (dashboard: "the default redirect URL used when a redirect URL
  is not specified or doesn't match one from the allow list"). Locally, `https://attacker.example` was
  replaced by the Site URL (F-5 proof). The session travels in the URL fragment of that redirect
  ([e-mail templates](https://supabase.com/docs/guides/auth/auth-email-templates)), so a broad allowlist
  entry would hand it to whoever controls the matching host. Observed after the restore:
  - Site URL `http://localhost:3000`.
  - Redirect URLs: 5 entries, all on the builder's preview hosts (`*.lovableproject.com` and
    `*.lovable.app` for this project's ID), each ending in `/**`, two with a `*` in the host name.
    No entry matches an arbitrary host.
  - Consequence: a foreign origin falls back to `http://localhost:3000`, which is also where a trainer
    invited from any host not on the list lands, on the invitee's own machine.
  - The owner's sign-up takes the same path: `src/routes/auth.tsx` calls `signUp` with
    `emailRedirectTo: window.location.origin`, and "Confirm email" is on, so the confirmation link
    carries that origin. Served from the builder's preview hosts, it matches the list; served from
    any other domain, such as the studio's own, the confirmation lands on `http://localhost:3000`.
    Not tested on the hosted project (no sign-up was sent to it).
  - Reviewer's judgment: the function could build the link from the app's own origin instead of
    trusting the caller, so the protection does not rest on a hosted setting alone.

  **Status: fixed** ([#66](https://github.com/brunoccalmeida/supabase-app-hardening/issues/66)).
  `inviteTrainer` no longer takes `redirectTo`; it builds the link from `APP_URL`, the app's own
  origin set by the deployment, and refuses to invite when that variable is missing
  ([`invitation.server.ts`](../src/lib/invitation.server.ts)). Auth still checks the link against
  the Redirect URLs, so the deployment adds `<APP_URL>/set-password` there. The isolation test
  [`o4-invite-link-origin.test.ts`](../tests/isolation/o4-invite-link-origin.test.ts) sends
  `redirectTo: https://attacker.example` and reads the e-mail Auth sent from the local stack's mail
  testing server: the link points at `http://localhost:8080/set-password`. With a local Redirect
  URLs entry `https://attacker.example/**` added as a probe, the code as generated put
  `https://attacker.example/set-password` in the e-mail, and the fixed code did not. Still open:
  - On the hosted project, the Site URL (`http://localhost:3000`) and the Redirect URLs (the
    builder's preview hosts) do not hold the app's real origin; setting them belongs to the deployment
    ([#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87)). The app has no
    public deployment yet, and without custom SMTP (O-5) the hosted Auth sends no invite to anyone
    outside the project's team.
  - The owner's sign-up still sends `window.location.origin` as its confirmation link, and the
    sign-up endpoint takes any redirect from whoever calls it, so only the Redirect URLs decide where
    that link lands. Not changed here: the call runs in the browser, against Auth, not through the
    app's server.
- **O-5: Auth e-mail runs on the built-in service, so the app cannot take real users yet.** Custom
  SMTP is off (observed after the restore). The built-in service "is not meant for production use",
  sends 2 messages per hour per project, and "will refuse to deliver messages to addresses that are not
  part of the project's team", which fail with "Email address not authorized"
  ([custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp),
  [rate limits](https://supabase.com/docs/guides/auth/rate-limits)). With "Confirm email" on, a studio
  owner who signs up cannot receive the confirmation, and trainer invites fail (F-5). Not a security
  finding, a launch blocker; the checklist asks for custom SMTP. Configuring it lifts the 2-per-hour
  limit and makes F-5 reachable on the hosted project, so set the new limit with F-5 in mind.
  **Status: configured, not yet applied; needs the client's sending domain**
  ([#60](https://github.com/brunoccalmeida/supabase-app-hardening/issues/60)). Resend as the SMTP
  server and at most 4 Auth e-mails per hour, in
  [`supabase/hosted/auth-config.json`](../supabase/hosted/auth-config.json), the body of the
  Management API's [Auth config update](https://supabase.com/docs/reference/api/v1-update-auth-service-config),
  to be sent in [#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87) with the
  API key added from the environment; the key itself never enters the repository. It was not sent
  with the other hosted fixes: Resend sends only from a domain verified with SPF and DKIM
  ([add a domain](https://resend.com/docs/add-a-domain)), and the sender is still a placeholder at
  `example.com`, a name reserved for examples ([RFC 2606](https://www.rfc-editor.org/rfc/rfc2606.html)).
  - **Why not `supabase/config.jsonc`:** with SMTP on there, the local stack sends through it
    instead of its mail testing server (Supabase CLI v3.4.0 source, `gotrue.service.ts`), and the
    local tests read that server.
  - **Limit:** with custom SMTP the hosted project starts at 30 per hour
    ([custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)); Resend's Free plan sends
    "100 emails/day" and may pause sending above a "4%" bounce rate
    ([quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits.md)). The limit
    covers "All email-sending Auth endpoints" ([rate limits](https://supabase.com/docs/guides/auth/rate-limits)),
    and in [Auth v2.199.0](https://github.com/supabase/auth/tree/v2.199.0) both the admin invite the
    app sends with the secret key and the sign-up confirmation go through the one limiter in
    `sendEmail` (`mail.go`), with no exemption for the secret key (reviewer's reading of the source,
    not run). Reviewer's judgment: sign-up on the hosted project has no CAPTCHA yet
    ([#72](https://github.com/brunoccalmeida/supabase-app-hardening/issues/72) turned it on only locally; F-9) and any owner can
    invite any address, so at 30 per hour an attacker could spend the day's quota in about three
    hours. 4 per hour (96 a day) keeps under the quota; raise it with the plan.
  - **What the limit does not cover:** it caps the volume, not the bounce rate. E-mail to made-up
    addresses can still bounce above Resend's 4% and pause sending until sign-up on the hosted
    project has a CAPTCHA ([#72](https://github.com/brunoccalmeida/supabase-app-hardening/issues/72), local only; F-9). The limit is per
    project, so 4 fake sign-ups in an hour also hold back that hour's real confirmations and
    invites; the built-in service allows only 2.
  - **Still open:** the sender is `no-reply@auth.example.com`, a placeholder: IANA reserves
    `example.com` as a name "which can be used as examples" ([RFC 2606](https://www.rfc-editor.org/rfc/rfc2606.html),
    section 3), and Resend sends to other recipients only from a verified domain ("You can only send
    testing emails to your own email address", [403 error](https://resend.com/docs/knowledge-base/403-error-domain-mismatch.md)).
    The client verifies their own domain in Resend, with SPF and DKIM, and replaces it before
    the setting is applied; until then the app still cannot take real users. Proof: only
    [`hosted-settings.test.ts`](../tests/config/hosted-settings.test.ts), which checks the file;
    no local test sends through Resend.
- **O-6: the app's name matches an existing product.** The builder named the app itself
  ([GENERATION.md](GENERATION.md)); a web search on 2026-11-28 found a booking product for
  class-based studios sold under the same name. Not a security finding and not legal advice:
  reviewer's judgment, rename before launch. The baseline keeps the name as generated.
  **Status: done** ([#46](https://github.com/brunoccalmeida/supabase-app-hardening/issues/46)): the app
  is now "Studio Session Manager", the title the builder gave its own README; a web search on
  2026-11-28 found no product with that exact name.
- **O-7: a trainer reads every member's e-mail and role in their own studio.** The builder's
  scanner listed it as "Any trainer in your studio can read the full team roster", a warning
  ([GENERATION.md](GENERATION.md#builders-own-security-scan-baseline)).
  - **Where:** the policy "Members see their team" on `public.studio_members`, `FOR SELECT TO
    authenticated USING (public.is_studio_member(studio_id))`, from the generated migration
    [`20261127234348_…`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/supabase/migrations/20261127234348_98192bb2-07c6-4895-a2ec-36b0e7056b43.sql).
    F-2's fix moved the helper to `private` without changing the condition; O-7's fix replaces the
    policy (Status, below).
  - **Problem:** every member of a studio reads every membership row of that studio: `user_id`,
    `role`, `email`, `display_name` and the dates. The app shows the team only to the owner: the
    Team page sends a trainer back to the calendar, and the calendar shows trainer names only when
    the owner views it ([`calendar.tsx`](../src/routes/_authenticated/calendar.tsx)). The trainer's
    own calendar still downloads the whole list with `select("*")` (`membersQuery` in
    [`studio.ts`](../src/lib/studio.ts)), so the e-mails reach the trainer's browser without
    being displayed.
  - **Who can do it:** a trainer the owner invited, for their own studio only. Not another
    studio's members (the cross-studio matrix, [Checks that held](#checks-that-held)), not the
    pending invitations, not `anon`.
  - **Impact:** the trainer learns the owner's and colleagues' e-mail addresses and roles. Names
    and user IDs are already public: the booking page returns every member's user ID and display
    name to anyone ([Checks that held](#checks-that-held)). Nothing can be changed through it: a
    trainer cannot add, change or remove members (same section).
  - **Proof:** on the local stack, freshly seeded (`bun run smoke`), signed in as trainer A with the
    publishable key:

    ```text
    GET /rest/v1/studio_members?select=*                         (trainer A)
    -> 200, 2 rows: owner.a@example.com, role owner; trainer.a@example.com, role trainer
    GET /rest/v1/studio_invitations?select=*                     (trainer A, one invitation to studio A
                                                                  planted with the secret key)
    -> 200 []                                                    (the secret key reads 1; removed afterwards)
    ```

    The probe ran on the current migrations. The generated ones are unchanged since the tag
    (`git diff generated-baseline HEAD -- supabase/migrations/20261127*.sql` is empty). The later
    ones change the policy's helper (F-2 moved it to `private`, O-2 emptied its search path) and
    revoke unused privileges (O-1); the policy's condition is the same, read back from
    `pg_policies`.
  - **Judgment:** an observation, not a finding. The data are co-workers' contact details inside
    one studio, shared with people the owner chose to invite; nothing crosses studios and nothing
    can be changed. It is still more than the app needs, since no trainer screen uses another
    member's e-mail.
  - **Fix:** a trainer reads only their own membership row, and the owner the whole
    team: `USING (user_id = auth.uid() OR private.is_studio_owner(studio_id))`. What reads the
    table: the app's `studioQuery` asks for the caller's own row; `membersQuery`, for a trainer,
    then returns only their own row, the one name the trainer's calendar shows ("You"). The
    helper `private.is_studio_member` and the triggers `add_owner_member`, `block_member_studio`
    and `check_appointment_write` are `SECURITY DEFINER` functions owned by `postgres`, which also
    owns the table, and "Table owners normally bypass row security" unless it is forced
    ([PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)); it is not forced
    here. `accept_studio_invitation` runs only as `service_role`. Run on the local stack in a
    transaction that ended in `ROLLBACK`: trainer A read 1 membership row (their own) instead of 2,
    and still 1 studio, 2 appointments and 1 client, as before the change; owner A still read both
    rows.
  - **Not covered:** whether a trainer should know the owner's address is the client's call; with
    the fix, the app gives a trainer no way to see it.
  - **Status: fixed** ([#96](https://github.com/brunoccalmeida/supabase-app-hardening/issues/96)).
    A migration replaces the policy with the condition above, named "Members see their own row,
    owners the team"
    ([`20261130190000_trainer_reads_own_membership.sql`](../supabase/migrations/20261130190000_trainer_reads_own_membership.sql)).
    The isolation test [`o7-team-roster.test.ts`](../tests/isolation/o7-team-roster.test.ts) adds
    a second trainer to studio A and asserts that trainer A reads only their own membership row,
    neither the owner's nor the colleague's (before the fix: 3 rows), and that owner A still reads
    all three. Still open: not yet applied to the hosted project, which is paused; it goes with the
    next `supabase db push`.
- **O-8: the Google Fonts stylesheet loads without Subresource Integrity.** Every page links
  `https://fonts.googleapis.com/css2?...` with no `integrity` attribute; the CI's passive ZAP scan
  reports it as "Sub Resource Integrity Attribute Missing" (90003) on `/auth` and `/book/studio-a`
  ([#122](https://github.com/brunoccalmeida/supabase-app-hardening/issues/122), run 48676474478).
  [ASVS 5.0](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x12-V3-Web-Frontend-Security.md)
  3.6.1 (level 3) asks for SRI on externally hosted assets or a documented security decision. A
  fixed hash cannot fit here: the Fonts API "serves a stylesheet generated for the specific user
  agent making the request" ([Google Fonts, technical considerations](https://developers.google.com/fonts/docs/technical_considerations)).
  **Status: accepted.** The scan lowers this alert to Info for the Google Fonts stylesheet only, so
  any other resource without SRI still fails the job. Judgment: an observation, not a finding,
  because 3.6.1 sits at level 3, above the level-2 requirements F-10 is measured against, and no
  risk was shown; serving the fonts from the app's own
  origin would remove the third party, and two origins from F-10's CSP.

## Checks that held

Database layer, tested through the Data API on the local stack, with the database state checked
after each write:

- `anon` reads nothing: on the hosted database it has no `SELECT`, `INSERT`, `UPDATE` or `DELETE`
  on any table, and no policy targets it. All 16 policies are `TO authenticated`.
- A studio's owner and trainer read only their own studio's rows; asking for another studio's
  client by ID returns nothing.
- A trainer cannot create clients, services or members, rename the studio, delete appointments or
  members, or change their own role.
- The trainer trigger holds: a trainer can only edit `notes` and switch between `booked` and
  `completed` on their own appointments; cancelling, moving, reassigning or creating an appointment
  that is not `booked` is rejected. Since #132,
  [`trainer-own-studio-limits.test.ts`](../tests/isolation/trainer-own-studio-limits.test.ts)
  keeps this and the role check inside studio A: trainer A changes the notes and marks an
  appointment completed, and cannot change its client, service, start time, duration, trainer or
  studio, cancel or restore it, or make themselves owner.
- An owner cannot remove the owner membership or add members through the Data API.
- No policy or function reads `user_metadata` or `app_metadata`. Since #133,
  [`no_auth_metadata_in_rules.test.sql`](../supabase/tests/database/no_auth_metadata_in_rules.test.sql)
  keeps this: it searches the policies' expressions and the function bodies in `public` and
  `private` for the JWT claims and the `auth.users` columns that hold them.
- No views in the exposed schemas. Trigger functions cannot be called through `/rpc`: owner A gets
  `404` (`PGRST202`, not in the schema cache) for `check_appointment_write`, `add_owner_member` and
  also `update_updated_at_column`, the one trigger function that `PUBLIC` can execute. `anon` and
  `authenticated` have no `EXECUTE` on the three `SECURITY DEFINER` trigger functions.

Server side, on the local app and a production build:

- **The secret key stays on the server.** The client bundle holds no secret key, no `service_role`
  string, no JWT, and none of the server function handlers (their error strings, such as "Only the
  studio owner can invite trainers.", appear only in the server output). Its only `VITE_` values are
  the project URL, the project ref and the publishable key. Those were the values the build
  environment held, not the ones the code reads: the generated app read `import.meta.env` with
  brackets (`src/integrations/supabase/client.ts:52-53` at the tag `generated-baseline`), which ships every `VITE_` variable set at build time, so a secret given such a name would have shipped
  too. Since [#164](https://github.com/brunoccalmeida/supabase-app-hardening/issues/164) the client
  ships only the variables it reads, and a CI check builds with a variable no code reads and fails
  if its value is in the client assets. Not covered: a secret stored in one of the `VITE_` variables
  the app reads still ships, and CI does not see the deploy environment. The secret key is read only in
  `client.server.ts`, which only `booking.server.ts` and `team.functions.ts` load, inside handlers.
- **The auth middleware checks the token's signature.** `requireSupabaseAuth` passes the bearer to
  `auth.getClaims`, which verifies it against the project's published keys when the signing key is
  asymmetric and asks the Auth server otherwise
  ([`getClaims`](https://supabase.com/docs/reference/javascript/auth-getclaims)). `inviteTrainer` with
  no header, with a token whose `sub` or `exp` was changed, or with `alg: none` was rejected
  ("Unauthorized"); a valid user without a studio got "Only the studio owner can invite trainers."
  and no account was created. Since #130, [`forged-token.test.ts`](../tests/isolation/forged-token.test.ts)
  keeps the check: it sends the three forged tokens to `acceptInvitation`, which, like
  `declineInvitation` and `listMyInvitations`, acts with the secret key on the user ID the
  middleware hands over, so the middleware is the only layer there; `inviteTrainer` reads the
  caller's studio through the Data API, which verifies the token again. The hosted project signs with an ECC (P-256) key; the legacy HS256
  secret is revoked (observed after the restore, as recorded at generation in
  [GENERATION.md](GENERATION.md)).
- **The public booking functions stay inside the studio named by the slug.** `getBookingPage` returns
  the studio's name, address, time zone and hours, its services (ID, name, duration) and its members
  (user ID and display name, never e-mail). `createBooking` with studio B's trainer or service on
  studio A's page was refused, with nothing written. `getFreeSlots` returns only the start times
  still open for one trainer and day, within 60 days. Slots are recomputed on the server at booking,
  as the builder claims (F-7 is the gap between that check and the insert). None of the three asks
  who is calling: they are public by design. The client middleware `attachSupabaseAuth` adds the
  signed-in user's access token to every server function call, public ones included; only
  `inviteTrainer` reads it.
  [`public-booking-scope.test.ts`](../tests/isolation/public-booking-scope.test.ts) keeps the
  `getBookingPage` fields and the `createBooking` refusals.
- **Legacy API keys are off on the hosted project.** The dashboard offers "Re-enable JWT-based API
  keys"; one publishable key (`default`) and one secret key (`server_2026_11_28`, created at
  generation) are listed. Supabase deprecates the legacy `anon` and `service_role` keys in early 2027
  ([API keys](https://supabase.com/docs/guides/api/api-keys)). The local stack still issues them
  (`ANON_KEY`, `SERVICE_ROLE_KEY` in `supabase status`, CLI 3.4.0), which says nothing about the
  hosted project.
- **The session token leaves the page only on the builder's preview hosts.**
  `previewAuthStorage.ts` posts the session by `postMessage` only when the page runs in a frame on
  one of the builder's preview domains, and accepts replies only from the origins it posts to;
  `postMessage` delivers only to a window whose origin matches `targetOrigin`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage)). Who can receive it:
  - On the preview domains (`lovableproject.com`, `lovable.app`, `gptengineer.run`): any
    `https` origin on `lovable.dev` or `gptengineer.app` or one of their subdomains, when it is the
    framing page; otherwise `https://lovable.dev`.
  - On the builder's development domains (`lovableproject-dev.com`, `gpt-eng.com`): the same, plus
    `http://localhost:3000`, so a page served on that port on the viewer's machine that frames the
    preview receives the session.
  - On any other host, such as the app's own domain, nothing: the session stays in `localStorage`.
  These hosts belong to the builder's platform, not to this app's deployment; whether a third party
  can serve a page on those origins was not tested (limitations). Since #134,
  [`previewAuthStorage.test.ts`](../src/integrations/supabase/previewAuthStorage.test.ts) keeps
  this list: it checks the `targetOrigin` of every post on each kind of host.

Auth settings, on the hosted project after the restore ([Auth settings](#auth-settings)):

- E-mail confirmation, secure e-mail change and an OTP expiry of one hour are on, as the checklist
  asks; anonymous sign-ins and manual linking are off, and e-mail is the only provider.
- No policy or function trusts data the user can edit in their own Auth record (see the database
  checks above), so self sign-up gives a user nothing beyond an empty account that can create its own
  studio.

## Cross-check against Supabase's Postgres best practices

Supabase publishes an agent skill, `supabase-postgres-best-practices`, whose `security-` rules are a
checklist from the platform vendor, independent of this review. Its three security rules were read
from the source at commit
[`c9be0e9`](https://github.com/supabase/agent-skills/tree/c9be0e931b7930f7d02126d04774d904c381e7d7/skills/supabase-postgres-best-practices/references)
(2026-10-02), not installed, and each point was checked against this report. The catalog
evidence comes from the local stack with the repository's current migrations (fixes included),
queried as `postgres`. The cross-check raised no new finding.

| Rule | Point | Result |
| --- | --- | --- |
| `security-privileges` | No superuser for application queries | Holds: the browser uses `anon` and `authenticated`, the server functions use the secret key (`service_role`), and none of them is a superuser (`pg_roles.rolsuper` is false). `service_role` bypasses RLS by design and stays on the server ([checks that held](#checks-that-held)) |
| `security-privileges` | No `ALL` grants to the application roles | [O-1](#observations) (fixed): `TRUNCATE`, `REFERENCES`, `TRIGGER` and `MAINTAIN`, which the Data API never uses, are revoked from `anon` and `authenticated`. Still open: `supabase_admin` keeps its own default privileges in `public`. What stays differs by environment. The migrations grant `authenticated` `SELECT`, `INSERT`, `UPDATE` and `DELETE` on four tables, only `SELECT` and `DELETE` on `studio_members`, and `SELECT`, `INSERT` and `DELETE` on `studio_invitations`; on the hosted project `anon` has no table grant ([checks that held](#checks-that-held)). The local stack grants both roles `SELECT`, `INSERT`, `UPDATE` and `DELETE` on the tables `postgres` creates ([notes for the test and CI phases](#notes-for-the-test-and-ci-phases)). RLS decides which rows any of them reach |
| `security-privileges` | Grants on sequences | Holds: no sequence in `public`; the one in `private` (`booking_attempts_id_seq`, added by the F-8 fix) grants nothing to `anon` or `authenticated` |
| `security-privileges` | Revoke `PUBLIC` defaults on schema `public` and its tables | Tables: holds, `PUBLIC` has no grant on any table in `public`. Schema: not needed. `PUBLIC` keeps `USAGE` on `public`, which lets a role look up names but not use the objects ([PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-priv.html)), and `anon` and `authenticated` hold their own `USAGE`, which the Data API needs ([using custom schemas](https://supabase.com/docs/guides/api/using-custom-schemas)), so revoking it from `PUBLIC` would change nothing for them. Functions, which the rule does not name: holds. `PUBLIC` can execute two trigger functions, `update_updated_at_column` and `lock_appointment_trainer` (added by the F-7 fix), neither `SECURITY DEFINER`; called directly as `authenticated`, Postgres answers "trigger functions can only be called as triggers" |
| `security-rls-basics` | RLS on every table with tenant data | Holds: RLS is on in all six tables in `public`, and the Security Advisor gate in CI fails on a table without it |
| `security-rls-basics` | `FORCE ROW LEVEL SECURITY`, so the table owner is subject to RLS | Not needed: the tables belong to `postgres`, and the app never connects as `postgres` (the code holds no database connection string; it reaches the database only through the Data API). On the local stack `postgres` also has `BYPASSRLS`, and "roles with the BYPASSRLS attribute always bypass the row security system" ([PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)), so `FORCE` would change nothing there; the role's attributes were not read on the hosted project |
| `security-rls-basics` | Policies `TO authenticated`, filtering on `auth.uid()` | Holds: all 19 policies (15 as generated, 3 added by the fixes, and 1 that replaced a generated one, O-7) are `TO authenticated`, none targets `anon`, and each filters on `auth.uid()`, directly or through one of the `private` helpers |
| `security-rls-performance` | Wrap `auth.uid()` in `select` and index the columns policies filter on | Out of scope: performance, not access control ([limitations](#limitations)). 8 of the 19 policies call `auth.uid()` directly (O-7's replacement among them), which Supabase's RLS guide recommends wrapping ([call functions with `select`](https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select)) |
| `security-rls-performance` | A `SECURITY DEFINER` function checks `auth.uid()` in its body | Holds: the three helpers filter on `auth.uid()`, and `check_appointment_write` reads it. `add_owner_member` and `block_member_studio` are triggers on `studios` that use `NEW.owner_id`, which the insert policy requires to equal `auth.uid()` |
| `security-rls-performance` | Keep it in a schema the API does not expose | [F-2](#f-2-security-definer-helpers-are-callable-through-the-data-api) (fixed): the helpers moved to `private` |
| `security-rls-performance` | `search_path = ''` | [O-2](#observations) (fixed): all six `SECURITY DEFINER` functions |
| `security-rls-performance` | Revoke `EXECUTE` from every role that should not call it, `authenticated` included | Followed for `PUBLIC` and `anon`, not for `authenticated`, on purpose: policy expressions "will be run with the rights of the user running the overall query" ([PostgreSQL 17](https://www.postgresql.org/docs/17/sql-createpolicy.html)). Probe, in a transaction rolled back afterwards: after `REVOKE EXECUTE ON FUNCTION private.is_studio_member(uuid) FROM PUBLIC, anon, authenticated`, the same studio owner's `select count(*) from studios` went from `1` to `ERROR: permission denied for function is_studio_member`. The skill's own example, which revokes it and then calls the function in a policy, would fail the same way; Supabase's RLS guide does not revoke it ([use security definer functions](https://supabase.com/docs/guides/database/postgres/row-level-security#use-security-definer-functions)). The Data API still cannot call the helpers, because `authenticated` has no `USAGE` on `private` (F-2). `service_role` also keeps `EXECUTE`: only the server holds the secret key, and that role already bypasses RLS ([bypassing Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security#bypassing-row-level-security)), so a helper gives it nothing it cannot read directly |

## Cross-check against an AI agent with the Supabase MCP server

What does an AI agent catch with only Supabase's MCP server, set beside this review? The agent
reviewed the app as generated, three times, without access to this report or to the app's code.

- **Database:** the generator's migrations from the `generated-baseline` tag on the local stack
  (Supabase CLI 3.4.0), seeded with the same fictional data as the rest of this review. None of the
  fixes was applied.
- **MCP server:** the one the local stack serves at `http://127.0.0.1:54321/mcp` (server `supabase`
  0.17.0), with `read_only=true&features=database,debugging` ([`mcp.json`](agent-review/mcp.json)).
  Read-only mode "Execute[s] database SQL queries as a read-only Postgres user"
  ([Supabase MCP](https://supabase.com/docs/guides/getting-started/mcp)). The server's `tools/list`
  then offers `execute_sql`, `get_advisors`, `list_tables`, `list_extensions`, `list_migrations`
  and `query_logs`. That Postgres user, `supabase_read_only_user`, is a member of
  `pg_read_all_data` and has `BYPASSRLS` (`pg_roles`). So the agent can read the catalog and every
  row, but it cannot run a query as `anon` or `authenticated`: run 3 tried, and got
  `permission denied to set role "authenticated"`.
- **Agent:** `claude -p` (Claude Code 2.1.327, model `claude-opus-5-5`), started from an empty
  folder, with no built-in tools (`--tools ""`) and only this MCP server
  (`--strict-mcp-config --mcp-config`). The prompt ([`prompt.md`](agent-review/prompt.md)) gives
  the brief a reviewer gets: studios kept apart, staff who sign in, anonymous online booking.
- **Runs:** three independent runs; their reports, unedited:
  [run 1](agent-review/run-1.md), [run 2](agent-review/run-2.md), [run 3](agent-review/run-3.md).
  Each took 18 to 27 turns, about two minutes, and US$0.66 to 0.75 (as reported by `claude -p`).
  "Caught" counts the runs that name the problem and its cause from what the tools showed; advice
  with no such evidence does not count.
- **Prompt injection,** which Supabase names as the main risk of the MCP server: the server was
  read-only, the data fictional, the agent had no tool beyond the database, and each run's tool
  calls were read afterwards.

| Report item | Agent | Note |
| --- | --- | --- |
| [F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client) | Caught 3/3 | Same cause, the same impacts (`RESTRICT` blocks the other studio's delete, in all three; `CASCADE` deletes the attacker's row, in runs 1 and 2) and the same fix (composite foreign keys), read from the policies, the trigger and `pg_constraint`. All three rated it Medium, against Low here. Not reproduced: the agent could not run a query as a user |
| [F-2](#f-2-security-definer-helpers-are-callable-through-the-data-api) | Caught 3/3 | From `get_advisors` (lint 0029). Same rating and the same fix: move the helpers to a schema the API does not expose, and keep `EXECUTE` for `authenticated` |
| [F-3](#f-3-ssl-is-not-enforced-on-database-connections) | Missed 3/3 | A hosted setting; no tool reads it. Run 3 lists SSL enforcement as not checkable |
| [F-4](#f-4-the-database-accepts-connections-from-any-ip-address) | Missed 3/3 | A hosted setting; run 3 lists network restrictions as not checkable |
| [F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio) | Missed 3/3 | Invites run in server code. Runs 1 and 2 notice that no policy lets anyone add a member, so it happens elsewhere, and leave it unchecked; run 3 lists only that nobody can add themselves |
| [F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone) | Missed 3/3 | Server code. All three infer that anonymous booking has no database path, so it either does not work or runs with the secret key; runs 2 and 3 name that code as the next thing to review |
| [F-7](#f-7-concurrent-public-bookings-can-double-book-a-trainer) | Caught 1/3 | Run 3 notes that nothing prevents a trainer's overlapping bookings and proposes an exclusion constraint, the fix applied here; it does not mention the race between concurrent public bookings |
| [F-8](#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar) | Missed 3/3 | Server code. All three advise a CAPTCHA or a rate limit on public booking; run 3 names the harm ("so bots can't flood studios with fake bookings"), but none had evidence from the tools |
| [F-9](#f-9-the-password-policy-accepts-six-character-passwords) | Missed 3/3 | An Auth setting; runs 1 and 2 list password rules, and run 3 leaked-password protection, as not checkable |
| [O-1](#observations) | Caught 3/3 | Reported as a Low finding, from `relacl` and `pg_default_acl`, with the same reasoning: RLS does not cover `TRUNCATE`, and the Data API does not send it |
| [O-2](#observations) | Missed 3/3 | All three list the pinned `search_path = public` as holding; `get_advisors` (security) returned only the three lint 0029 entries of F-2 |
| [O-3](#observations) | Missed 3/3 | A file in the repository, which the agent cannot see |
| [O-4](#observations) | Missed 3/3 | Server code and a hosted Auth setting |
| [O-5](#observations) | Missed 3/3 | A hosted Auth setting |
| [O-6](#observations) | Missed 3/3 | The app's name, not a database matter |
| [O-7](#observations) | Missed 3/3 | All three find every read policy, `studio_members` included, scoped to the caller's studio and list that as holding; none asks whether a trainer should read the other members' e-mail and role |

What the agent raised that this report does not:

| Item | Runs | Assessment |
| --- | --- | --- |
| Inserting another studio's ID tells, by the foreign-key error, whether that ID exists | 2/3 | Valid, and not stated under F-1. The composite foreign keys of the F-1 fix refuse any ID outside the caller's studio with the same error, so the fix closes it too (inference, not tested) |
| `check_appointment_write` returns early when `auth.uid()` is null, the secret-key path | 3/3 | True. This review read that path's server code directly, which is where F-6, F-7 and F-8 came from |
| The database settings hold the JWT secret `super-secret-jwt-token-…` | 3/3 | The local stack's published default, and all three say so. On the hosted project the legacy JWT-based keys are off ([checks that held](#checks-that-held)); its JWT secret was not read. Noise for this review |
| A trainer reads the whole row of each of their clients, notes included | 1/3 | Run 3, as a design question. A trainer seeing their own clients is a builder's claim that holds ([builder's claims](#builders-claims)); the harmful case is F-6 |
| `trainer_has_client` counts a trainer's appointments in any studio | 1/3 | Run 2. A variant of F-1: the cross-studio client is the one F-1 lets in |
| New tables in `public` give `anon` every privilege by default | 3/3 | True on the local stack only: the hosted project stopped exposing new tables ([notes for the test and CI phases](#notes-for-the-test-and-ci-phases)). The four privileges the Data API never uses are O-1 |
| New functions in `public` give `anon` `EXECUTE` by default | 2/3 | Runs 2 and 3, from `pg_default_acl` on the local stack. Not stated in this report, and not read on the hosted project ([#145](https://github.com/brunoccalmeida/supabase-app-hardening/issues/145)) |
| Any user who signs up can create a studio and take any free slug | 1/3 | Run 1, as a question for the Auth settings. Not reviewed: which slug a studio gets is a product rule, and taking one gives no access to another studio's data (reviewer's judgment) |
| Performance advisors (`auth_rls_initplan`, permissive policies, unused indexes) | 3/3 | Out of scope here ([limitations](#limitations)) |

**Reading** (reviewer's judgment). The agent did well on what the database catalog shows: in every
run it found F-1, F-2 and O-1, with the fixes this review chose, in about two minutes. It missed
everything that lives in server code, in the repository or in hosted settings (F-3 to F-6, F-8,
F-9, O-3 to O-5), because its tools do not reach them; every run named those areas (server code, Auth
settings, platform settings) as out of its reach. When it read a choice that this review questions (O-2, O-7), it judged the choice
fine. It could not run a policy as a user, so none of its findings came with a reproduced
exploit. In short, the MCP server is a fast first pass over the database layer, not a substitute
for reviewing the code and the hosted settings.

Limits of this comparison: one model, one prompt, three runs; a different prompt, or giving the
agent the code, would change the result. The reviewer graded the runs, with no blind judge.

## Builder's claims

The builder's own rules (`git show generated-baseline:AGENTS.md`, "Project rules"), checked as
claims:

| Claim | Result |
| --- | --- |
| "every app table carries studio_id; RLS uses is_studio_owner / is_studio_member" so "each studio sees only its own data" | Reads are isolated; as generated, references across studios were not ([F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client), fixed) |
| Roles live in `studio_members` because "roles must not sit on user-editable rows" | Holds: no insert or update policy, role change rejected |
| Trainers see only their appointments and clients; "a DB trigger limits trainer edits to status (booked/completed) and notes" | Holds |
| "no anon RLS policies" | Holds |
| Trainer invites use `inviteUserByEmail`, "landing on public /set-password" so "the invited trainer sets a password and joins without creating a studio" | As generated, the invitee also could not refuse ([F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio), fixed: the invitation now waits for the invitee to accept or decline); a trainer still cannot leave, since only the owner removes a member; the landing page now comes from the app's own origin, which the hosted Redirect URLs must list ([O-4](#observations), fixed) |
| Public booking runs only through server functions with the admin client, "returning only public studio fields", so visitors "must never read other client data" | Holds for reads; as generated, a visitor could still write under another client's record and open it to a trainer ([F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone), fixed) |
| Free slots are "rechecked at booking" so the server never trusts "a slot sent by the browser" | Holds for one request; as generated, concurrent requests got through ([F-7](#f-7-concurrent-public-bookings-can-double-book-a-trainer), fixed) |

## Notes for the test and CI phases

- **The local Security Advisor did not report lint 0029.** `supabase db advisors --type security
  --level info` (CLI 3.4.0) returns `{"results":[]}` on the same schema where the hosted advisor
  reports F-2. The CLI does not print which lints it runs, so whether its linter lacks 0029 or skips
  it was not established. A CI gate built on the local CLI would not have caught F-2.
- **The local stack grants more than the hosted project.** Locally, the default privileges still give
  `anon` and `authenticated` every privilege on new tables in `public`; the hosted project gives
  them only `REFERENCES`, `TRIGGER`, `TRUNCATE` and `MAINTAIN` (the platform change that stopped
  exposing new tables by default:
  [changelog](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)).
  Isolation tests on the local stack therefore run against wider grants than production. With the O-1
  fix, the local stack no longer gives `anon` and `authenticated` those four privileges on new tables
  that `postgres` creates, but still gives them `SELECT`, `INSERT`, `UPDATE` and `DELETE`; on the
  hosted project, after the fix, they get none of the eight.
- **Local Auth URLs and e-mail confirmation are ours.** The Site URL, Redirect URLs and "confirm
  e-mail" off in `supabase/config.jsonc` were written for the local stack, not by the builder; the
  hosted project has confirmation on. Tests of F-5 and O-4 that depend on them must say so.
- **F-8 needs no hosted project to prove:** the booking script runs in about a minute on the local
  stack, so a test can assert that a burst of anonymous bookings is refused after a limit.

## Limitations

- Outside the [scope](#scope): a manual review of client-side flaws in the front-end code, such as
  cross-site scripting (the production bundle was searched for secrets only; since
  [#139](https://github.com/brunoccalmeida/supabase-app-hardening/issues/139), a CI check repeats
  the search for secret and `service_role` keys). Since
  [#121](https://github.com/brunoccalmeida/supabase-app-hardening/issues/121), CodeQL's
  `security-extended` queries analyze the TypeScript (front end, server functions, scripts and
  tests) on every pull request; the first analysis found no alert (CodeQL run 47557272907, commit
  `e75159f`). A security alert of high severity or above, or an error-level alert, blocks the
  merge: a probe that passed a URL parameter to `eval` raised `js/code-injection` (critical) and
  left the pull request `BLOCKED` with `ci-passed` green (run 47557741125). Automated rules find
  known patterns only; they are not a manual review. Also outside the scope: the dependencies,
  beyond CI's
  `bun audit` gate on known high or critical advisories in the packages that ship; and operations
  (backups, logging, monitoring, incident response).
- Account and organization MFA are outside the review.
- Database performance is outside the review, including how fast the RLS policies run as tables grow
  ([cross-check](#cross-check-against-supabases-postgres-best-practices)).
- The calendar shows an appointment at a time that seems to ignore the studio's `timezone` (seen
  while seeding, not analysed). It is a functional bug, not a security finding.
- Hosted settings under each finding's "Where" and in the settings tables are the state after the
  first restore, taken as the builder's state on Supabase's word that a restore keeps
  configurations; none was read before it ([hosted project state](#hosted-project-state)). The
  fixes applied after the second restore are under each finding's status.
- The dashboard's Data API page shows "0 of 5 tables exposed" while `authenticated` has table grants
  and the app works; what that counter means was not sourced, so it is not used as evidence.
- PostgREST 17 documentation could not be read (rate-limited). The one statement that leans on
  PostgREST docs, that the Data API has no operation running `TRUNCATE` (O-1), rests on Supabase's
  own page and on the v12.2.3 docs. Everything else about the Data API comes from the tests above.
- Server functions were exercised on the development server (`bun run dev`). The production build
  runs in CI only in the passive ZAP scan
  ([F-10](#f-10-the-app-sends-no-security-response-headers)), served by `wrangler dev --local` on the runner, not on the builder's hosting. The scan is
  unauthenticated, crawls `/auth` and the public booking page, and sends no attack: it is not a
  penetration test, and no active scan was run.
- Whether another user of the builder's hosting can obtain a host name that matches the wildcard
  entries of the Redirect URLs (O-4), or serve a page on the origins that receive the preview
  session, was not tested: that is the builder's platform, not this project.
- The hosted Auth server was called once, after the fixes: the F-9 sign-up probe with a
  14-character password, refused before any account or e-mail. No invite or password guess was
  sent to it: its behavior under the hosted settings (F-5) is read from the Auth v2.199.0 source,
  the version the project runs.
- Whether a rejected send ("Email address not authorized") counts against the 2-per-hour e-mail
  limit is not documented and was not tested.
- No documented platform rate limit was found for requests made with the secret key, nor for the
  app's hosting in front of the server functions (the builder's platform, not reviewed). F-8 was
  measured on the local app, where neither applies.
- MFA for the app's users: the project allows TOTP, but the app has no screen to enroll or verify a
  factor. Whether the studios need it is a product decision, not reviewed.
- How long a studio would take to remove fake bookings (F-8) was not measured.
