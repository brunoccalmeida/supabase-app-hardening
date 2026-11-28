# Audit report

Security review of the Supabase configuration (RLS, auth, keys) of the app in this repository, as
it came out of the AI app builder (tag `generated-baseline`; how it was generated:
[GENERATION.md](GENERATION.md)). This is a configuration review, not a penetration test.

## Executive summary

_Written when the review is complete (Auth settings and abuse paths are still being reviewed)._

## Scope

| Part | Status |
| --- | --- |
| Database layer: grants, RLS per table and operation, `SECURITY DEFINER` functions, triggers, views, Security Advisor, SSL enforcement, network restrictions | Done (this version) |
| Keys and server-side access: secret key use, committed `.env`, legacy keys | Pending |
| Auth settings and abuse paths | Pending |

## Method

- **Evidence comes from the database, not from HTTP status.** An update or delete blocked by RLS
  can answer `200` with zero rows, so every write test checks what is left in the database
  afterwards.
- **Database layer:** the generator's migrations, read from the `generated-baseline` tag, are applied
  unchanged to a local Supabase stack (Supabase CLI 3.4.0, Postgres 17), seeded with two
  fictional studios, each with an owner and a trainer who can sign in
  ([`scripts/seed/`](../scripts/seed/)). Attacks go through the Data API with the publishable key and
  a signed-in user's token, as a real client would.
- **Hosted project:** settings the repository cannot show (exposed schemas, grants on the hosted
  database, SSL enforcement, network restrictions, Security Advisor) were read from the dashboard and
  with read-only SQL. Nothing was changed there.
- **Severity:** [OWASP Risk Rating Methodology](https://owasp.org/www-community/OWASP_Risk_Rating_Methodology):
  likelihood and impact are each the average of their 0–9 factors (below 3 low, 3 to below 6
  medium, 6 to 9 high), combined in the method's severity matrix. Technical impact is used, since the
  app has no real business behind it. Each finding shows its factor scores in this order (likelihood factors: skill, motive, opportunity, size, ease of discovery, ease of exploit, awareness, intrusion detection; impact factors: confidentiality, integrity, availability, accountability); the scores are the reviewer's judgment.
- **Sources:** each recommendation cites the official documentation it comes from; anything not
  backed by a source is labelled as the reviewer's judgment.

## Hosted project state

The hosted project had been paused. It was restored on 2026-11-28 (API back at 16:14 UTC) only to
read its settings, and restoring creates a new instance
([Supabase: upgrading](https://supabase.com/docs/guides/platform/upgrading)). So:

- Every hosted setting below is **observed after that restore**, not guaranteed to be the state
  the builder left.
- Before restoring, the database backup offered by the dashboard was downloaded (dump taken
  2026-11-28 00:53:55, Postgres `17.12.0.002`). Its grants and function definitions match what was
  read after the restore. The backup is not published: it contains account data.
- After the restore: Postgres `17.12.0.002`, Auth `2.199.0`, PostgREST `17.1`. The last applied
  migration is the builder's last one (`20261127235048`). Auth and PostgREST versions before the
  restore were not recorded.

## Findings

| ID | Finding | Severity |
| --- | --- | --- |
| [F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client) | An appointment can point at another studio's service or client | Low |
| [F-2](#f-2-security-definer-helpers-are-callable-through-the-data-api) | `SECURITY DEFINER` helpers are callable through the Data API | Low |
| [F-3](#f-3-ssl-is-not-enforced-on-database-connections) | SSL is not enforced on database connections | Medium |
| [F-4](#f-4-the-database-accepts-connections-from-any-ip-address) | The database accepts connections from any IP address | High |

### F-1: An appointment can point at another studio's service or client

- **Where:** `public.appointments`; policies `Owners manage appointments` and
  `Trainers book own appointments`
  ([migration](../supabase/migrations/20261127234348_98192bb2-07c6-4895-a2ec-36b0e7056b43.sql)).
- **Problem:** the policies check that the appointment's `studio_id` belongs to the caller, but
  nothing checks that `service_id` and `client_id` belong to that same studio. The foreign keys only
  require the rows to exist.
- **Who can do it:** any signed-up user, since signing up lets a user create their own studio. The
  IDs needed are public: the booking page `/book/<slug>` returns every service ID of a studio to
  anyone.
- **Impact:** the owner of studio A can create, in studio A, an appointment that uses studio B's
  service. `appointments.service_id` is `ON DELETE RESTRICT`, so studio B can then no longer delete
  that service, and cannot see or remove the appointment that blocks it. No data of studio B is
  read: the embedded service comes back empty under RLS.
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

- **Severity: Low.** Likelihood 5.25, medium (5, 4, 7, 6, 3, 5, 4, 8); impact 0.75, low (0, 1, 1, 1).
- **Fix (direction):** make the studio part of the reference, for example composite foreign keys
  `(studio_id, service_id)` and `(studio_id, client_id)` against unique `(studio_id, id)` keys, or
  check it in the policy or the existing trigger. Chosen and tested in the fix phase.

### F-2: `SECURITY DEFINER` helpers are callable through the Data API

- **Where:** `public.is_studio_owner(uuid)`, `public.is_studio_member(uuid)`,
  `public.trainer_has_client(uuid)`, used inside the RLS policies.
- **Problem:** they run with their owner's privileges, which bypass RLS, and they live in `public`,
  an exposed schema, with `EXECUTE` granted to `authenticated`. Supabase: "A security definer
  function in an exposed schema is callable over the Data API with the creator's privileges" and
  "Never create one in a schema listed under 'Exposed schemas'"
  ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)).
- **Evidence:** the hosted Security Advisor reports all three as warnings of lint
  [0029 `authenticated_security_definer_function_executable`](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable),
  "any signed-in user can call it through `POST /rest/v1/rpc/<name>`".
- **Impact today:** none shown. The three functions only answer about the caller
  (`auth.uid()`): owner A asking about studio B gets `false` from each, `anon` gets `401
  permission denied`. The risk is the pattern: any later change to these functions is reachable by
  every signed-in user with elevated privileges.
- **Severity: Low.** Likelihood 5.1, medium (3, 1, 7, 6, 9, 1, 6, 8); impact 0, low (0, 0, 0, 0).
- **Fix (direction):** move the helpers to a schema that is not exposed (the RLS guide's example
  uses `private`), keep `EXECUTE` for `authenticated` so the policies still work.

### F-3: SSL is not enforced on database connections

- **Where:** hosted project, Database → Settings → SSL configuration: "Enforce SSL on incoming
  connections" is off.
- **Recommendation it misses:** "Turn on SSL Enforcement in the Database > Settings > SSL
  Configuration section of the Dashboard"
  ([production checklist](https://supabase.com/docs/guides/security/production-checklist)).
- **Impact:** only direct Postgres and pooler connections. The Data API used by the app already
  enforces TLS: "all HTTP APIs offered by Supabase (e.g., PostgREST, Storage, Auth) automatically
  enforce SSL" ([SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)). A
  client connecting directly without SSL would exchange query data in clear text, open to reading
  or tampering by anyone on the network path. The app itself makes no direct connections.
- **Not attributed:** no source found on whether new projects start with it off, so this report
  does not say whether it is the builder's choice or the platform default.
- **Severity: Medium.** Likelihood 3.9, medium (6, 4, 2, 2, 3, 1, 4, 9): it needs a client that
  connects directly without SSL and someone on its network path; impact 4.25, medium (6, 3, 1, 7).
- **Fix (direction):** turn it on. Supabase warns that it "immediately closes existing connections
  that don't use SSL".

### F-4: The database accepts connections from any IP address

- **Where:** hosted project, Database → Settings → Network restrictions: none ("Your database can be
  accessed by all IP addresses"). This is the platform default: with no restrictions, "the allowed
  CIDRs list is empty" and "All IPs can connect"
  ([network restrictions](https://supabase.com/docs/guides/platform/network-restrictions)).
- **Recommendation it misses:** "Enable Network Restrictions in the Database > Settings > Network
  Restrictions section of the Dashboard" ([production checklist](https://supabase.com/docs/guides/security/production-checklist)).
- **Impact:** the Postgres port and the pooler are reachable from anywhere; a connection still needs
  the database password. Restrictions do not cover the Data API or supabase-js.
- **Severity: High.** Likelihood 5.1, medium (6, 4, 0, 9, 9, 1, 4, 8); impact 8.5, high (9, 9, 9, 7).
  It only takes effect if the database password leaks or is guessed: the rating is for that
  scenario, as the method asks, and the finding is a missing layer of defence, not a way in by itself.
- **Fix (direction):** allow only the addresses that need direct access. Supabase notes that Edge
  Functions lose direct database access once restrictions apply (the app does not use them; to be
  confirmed in the fix phase).

## Observations

Not findings: no risk was shown, but each goes beyond what is needed.

- **O-1: `TRUNCATE`, `REFERENCES`, `TRIGGER` and `MAINTAIN` granted to `anon` and `authenticated` on
  every table.** They come from the platform's default privileges. `TRUNCATE` is not subject to
  RLS ([PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)), but "The Data API
  doesn't use these privileges, but SQL that runs as `anon` or `authenticated` can, such as a
  database function" ([hardening the Data API](https://supabase.com/docs/guides/api/hardening-data-api)).
  No function in the project runs `TRUNCATE`. Revoking them follows the same page's advice to grant
  "the minimum privileges each role needs".
- **O-2: `SET search_path = public` instead of `''`.** Supabase recommends "Set search_path = '' on
  every security definer function and schema-qualify the names inside it"
  ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). Not exploitable
  here: PostgreSQL's concern is schemas "writable by untrusted users"
  ([CREATE FUNCTION](https://www.postgresql.org/docs/17/sql-createfunction.html)), and on the hosted
  database neither `anon` nor `authenticated` can create objects in `public`; every table name in
  the functions is already schema-qualified. The hosted advisor raises no search path lint.

## Checks that held

Tested through the Data API on the local stack, with the database state checked after each write.

- `anon` reads nothing: on the hosted database it has no `SELECT`, `INSERT`, `UPDATE` or `DELETE`
  on any table, and no policy targets it. All 16 policies are `TO authenticated`.
- A studio's owner and trainer read only their own studio's rows; asking for another studio's
  client by ID returns nothing.
- A trainer cannot create clients, services or members, rename the studio, delete appointments or
  members, or change their own role.
- The trainer trigger holds: a trainer can only edit `notes` and switch between `booked` and
  `completed` on their own appointments; cancelling, moving, reassigning or creating an appointment
  that is not `booked` is rejected.
- An owner cannot remove the owner membership or add members through the Data API.
- No policy or function reads `user_metadata` or `app_metadata`.
- No views in the exposed schemas. Trigger functions cannot be called through `/rpc` (`404`,
  `PGRST202`), and no role has `EXECUTE` on them.

## Builder's claims about the database

The builder's own rules (`git show generated-baseline:AGENTS.md`, "Project rules"), checked as
claims:

| Claim | Result |
| --- | --- |
| "every app table carries studio_id; RLS uses is_studio_owner / is_studio_member" so "each studio sees only its own data" | Reads are isolated; references across studios are not ([F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client)) |
| Roles live in `studio_members` because "roles must not sit on user-editable rows" | Holds: no insert or update policy, role change rejected |
| Trainers see only their appointments and clients; "a DB trigger limits trainer edits to status (booked/completed) and notes" | Holds |
| "no anon RLS policies" | Holds |

Claims about invites, the public booking page and free slots belong to the keys and Auth parts of
the review.

## Notes for the test and CI phases

- **The local Security Advisor misses lint 0029.** `supabase db advisors --type security --level info`
  (CLI 3.4.0) returns no results on the same schema where the hosted advisor reports F-2. A CI gate
  built on the local CLI would not catch it.
- **The local stack grants more than the hosted project.** Locally, the default privileges still give
  `anon` and `authenticated` every privilege on new tables in `public`; the hosted project gives
  them only `REFERENCES`, `TRIGGER`, `TRUNCATE` and `MAINTAIN` (the platform change that stopped
  exposing new tables by default:
  [changelog](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)).
  Isolation tests on the local stack therefore run against wider grants than production.

## Limitations

- Account and organization MFA are outside the review.
- The calendar shows an appointment at a time that seems to ignore the studio's `timezone` (seen
  while seeding, not analysed). It is a functional bug, not a security finding.
- Hosted settings are the state after the restore described above.
- The dashboard's Data API page shows "0 of 5 tables exposed" while `authenticated` has table grants
  and the app works; what that counter means was not sourced, so it is not used as evidence.
- PostgREST 17 documentation could not be read (rate-limited); its behaviour was taken from the
  v12.2.3 docs and from the tests above.
