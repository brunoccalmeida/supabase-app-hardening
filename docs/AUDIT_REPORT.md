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
| Keys and server-side access: server functions that use the secret key, the auth middleware, trainer invites, committed `.env`, legacy keys, front-end bundle, session token hand-off | Done (this version) |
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
- **Server-side layer:** the app runs locally (`bun run dev`) against the same seeded stack, with
  the code at the `generated-baseline` tag. Server functions are called over HTTP directly, the way
  their client stub calls them, not only through the UI: TanStack Start server functions are
  "same-origin RPC endpoints", and access control is whatever the handler or its middleware
  checks ([server functions](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions)).
  The front-end bundle is read from a production build (`bun run build`).
- **Hosted project:** settings the repository cannot show (exposed schemas, grants on the hosted
  database, SSL enforcement, network restrictions, Security Advisor, Auth Site URL and Redirect URLs,
  API keys, JWT signing keys) were read from the dashboard and with read-only SQL. Nothing was
  changed there.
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

## Findings

| ID | Finding | Severity |
| --- | --- | --- |
| [F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client) | An appointment can point at another studio's service or client | Low |
| [F-2](#f-2-security-definer-helpers-are-callable-through-the-data-api) | `SECURITY DEFINER` helpers are callable through the Data API | Low |
| [F-3](#f-3-ssl-is-not-enforced-on-database-connections) | SSL is not enforced on database connections | Medium |
| [F-4](#f-4-the-database-accepts-connections-from-any-ip-address) | The database accepts connections from any IP address | High |
| [F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio) | Any signed-up user can lock any e-mail address into their studio | High |
| [F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone) | A public booking is filed under an existing client by e-mail alone | Medium |
| [F-7](#f-7-concurrent-public-bookings-can-double-book-a-trainer) | Concurrent public bookings can double-book a trainer | Low |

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
  that don't use SSL" ([SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)).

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
  Functions lose direct database access once restrictions apply
  ([network restrictions](https://supabase.com/docs/guides/platform/network-restrictions)) (the app does not use them; to be
  confirmed in the fix phase).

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
    answered `422` on the local stack, where e-mail confirmation is off (see the notes); how sign-up
    behaves with the hosted setting belongs to the Auth part of the review.
  - Within the app, only the inviter can release them, by removing the membership.
  - The same message also tells the inviter which addresses already have an account.
  - Each invite is an e-mail the platform sends in the app's name to an address the inviter chose.
  How many invites go out is bounded by the Auth e-mail rate limits, which belong to the Auth part of
  the review.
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

### F-6: A public booking is filed under an existing client by e-mail alone

- **Where:** server function `createBooking`
  ([`src/lib/booking.functions.ts`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/lib/booking.functions.ts)),
  which writes with the secret key, so no RLS policy applies to it.
- **Problem:** the booking form asks for name, e-mail and phone. If the studio already has a client
  with that e-mail (compared case-insensitively), the appointment is attached to that client, and the
  name and phone typed in the form are dropped. Nothing proves that the visitor owns the address.
- **Who can do it:** any visitor, with no account, who knows the e-mail of one of the studio's
  clients.
- **Impact:** appointments appear in the studio's calendar under a real client's name and contact
  details, booked by someone else, with nothing kept about who booked. The visitor learns nothing
  back: the answer is the same `{"ok":true}` whether or not the client existed. The builder's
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

- **Severity: Medium.** Likelihood 5.9, medium (3, 4, 9, 9, 3, 5, 6, 8); impact 3.25, medium
  (0, 3, 1, 9): the booking is anonymous, so it cannot be traced to anyone.
- **Fix (direction):** do not let an unauthenticated form write into an existing client record:
  keep online bookings as a separate, unconfirmed record that the studio reviews, or confirm the
  address before attaching it. Chosen and tested in the fix phase.

### F-7: Concurrent public bookings can double-book a trainer

- **Where:** `createBooking` and `freeSlots`
  ([`src/lib/booking.server.ts`](https://github.com/brunoccalmeida/supabase-app-hardening/blob/generated-baseline/src/lib/booking.server.ts)).
- **Problem:** the function reads the trainer's free slots, then inserts the appointment. Between
  the two, another request can take the same slot. No database constraint forbids two active
  appointments of one trainer at the same time.
- **Who can do it:** any visitor, by sending requests at the same moment. Two real visitors can also
  trigger it by chance.
- **Impact:** overlapping appointments for one trainer; the calendar shows them and the studio has
  to cancel one. Volume of fake bookings belongs to the Auth and abuse part of the review.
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
  - Reviewer's judgment: the function could build the link from the app's own origin instead of
    trusting the caller, so the protection does not rest on a hosted setting alone.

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
  that is not `booked` is rejected.
- An owner cannot remove the owner membership or add members through the Data API.
- No policy or function reads `user_metadata` or `app_metadata`.
- No views in the exposed schemas. Trigger functions cannot be called through `/rpc`: owner A gets
  `404` (`PGRST202`, not in the schema cache) for `check_appointment_write`, `add_owner_member` and
  also `update_updated_at_column`, the one trigger function that `PUBLIC` can execute. `anon` and
  `authenticated` have no `EXECUTE` on the three `SECURITY DEFINER` trigger functions.

Server side, on the local app and a production build:

- **The secret key stays on the server.** The client bundle holds no secret key, no `service_role`
  string, no JWT, and none of the server function handlers (their error strings, such as "Only the
  studio owner can invite trainers.", appear only in the server output). Its only `VITE_` values are
  the project URL, the project ref and the publishable key. The secret key is read only in
  `client.server.ts`, which only `booking.server.ts` and `team.functions.ts` load, inside handlers.
- **The auth middleware checks the token's signature.** `requireSupabaseAuth` passes the bearer to
  `auth.getClaims`, which verifies it against the project's published keys when the signing key is
  asymmetric and asks the Auth server otherwise
  ([`getClaims`](https://supabase.com/docs/reference/javascript/auth-getclaims)). `inviteTrainer` with
  no header, with a token whose `sub` or `exp` was changed, or with `alg: none` was rejected
  ("Unauthorized"); a valid user without a studio got "Only the studio owner can invite trainers."
  and no account was created. The hosted project signs with an ECC (P-256) key; the legacy HS256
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
  can serve a page on those origins was not tested (limitations).

## Builder's claims

The builder's own rules (`git show generated-baseline:AGENTS.md`, "Project rules"), checked as
claims:

| Claim | Result |
| --- | --- |
| "every app table carries studio_id; RLS uses is_studio_owner / is_studio_member" so "each studio sees only its own data" | Reads are isolated; references across studios are not ([F-1](#f-1-an-appointment-can-point-at-another-studios-service-or-client)) |
| Roles live in `studio_members` because "roles must not sit on user-editable rows" | Holds: no insert or update policy, role change rejected |
| Trainers see only their appointments and clients; "a DB trigger limits trainer edits to status (booked/completed) and notes" | Holds |
| "no anon RLS policies" | Holds |
| Trainer invites use `inviteUserByEmail`, "landing on public /set-password" so "the invited trainer sets a password and joins without creating a studio" | The invitee also cannot refuse or leave ([F-5](#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio)); the landing page depends on the hosted allowlist ([O-4](#observations)) |
| Public booking runs only through server functions with the admin client, "returning only public studio fields", so visitors "must never read other client data" | Holds for reads; a visitor can still write under another client's record ([F-6](#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone)) |
| Free slots are "rechecked at booking" so the server never trusts "a slot sent by the browser" | Holds for one request; concurrent requests get through ([F-7](#f-7-concurrent-public-bookings-can-double-book-a-trainer)) |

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
  Isolation tests on the local stack therefore run against wider grants than production.
- **Local Auth URLs and e-mail confirmation are ours.** The Site URL, Redirect URLs and "confirm
  e-mail" off in `supabase/config.jsonc` were written for the local stack, not by the builder. Tests of
  F-5 and O-4 that depend on them must say so.

## Limitations

- Account and organization MFA are outside the review.
- The calendar shows an appointment at a time that seems to ignore the studio's `timezone` (seen
  while seeding, not analysed). It is a functional bug, not a security finding.
- Hosted settings are the state after the restore described above.
- The dashboard's Data API page shows "0 of 5 tables exposed" while `authenticated` has table grants
  and the app works; what that counter means was not sourced, so it is not used as evidence.
- PostgREST 17 documentation could not be read (rate-limited). The one statement that leans on
  PostgREST docs, that the Data API has no operation running `TRUNCATE` (O-1), rests on Supabase's
  own page and on the v12.2.3 docs. Everything else about the Data API comes from the tests above.
- Server functions were exercised on the development server (`bun run dev`); the production build was
  read, not run. The handlers are the same code in both.
- Whether another user of the builder's hosting can obtain a host name that matches the wildcard
  entries of the Redirect URLs (O-4), or serve a page on the origins that receive the preview
  session, was not tested: that is the builder's platform, not this project.
- How the invite flow behaves when the hosted "confirm e-mail" setting differs from the local one
  belongs to the Auth part of the review.
