# Threat model

A short threat model of the Studio Session Manager, written after the
[security review of its Supabase configuration](AUDIT_REPORT.md) to show which part of the
system's surface each finding and test covers, and which part no one looked at. It follows the four
questions of the
[OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html):
what are we working on, what can go wrong, what are we going to do about it, and did we do a good
enough job.

How to read the tables:

- Each threat names its [STRIDE](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html)
  category: **S**poofing, **T**ampering, **R**epudiation, **I**nformation disclosure,
  **D**enial of service, **E**levation of privilege. Tenant isolation and privacy have their own
  tables, since an access check that holds for a user does not by itself keep studios apart.
- A row that names a finding gives its status and links to the finding's section in the report;
  what each fix leaves open is in the README's [Before / After](../README.md#before--after), the
  one place outside the report that lists it. The evidence for each finding is in the report, not
  repeated here.
- "No finding" means the threat was reviewed and the control held; the row says how that was
  checked, and says so when the check was by hand and no automated test keeps it. "Not reviewed"
  means the review did not look; those threats are listed in the README's
  [What this review does not cover](../README.md#what-this-review-does-not-cover).

## 1. What are we working on

The app runs as a TanStack Start server and a browser front end over one Supabase project. The
browser reaches the database in two ways: directly through the Data API with the publishable key,
where row-level security (RLS) is the only control, and through the app's server functions, which
hold the secret key and bypass RLS. The boundaries B1 to B5 are the labelled flows between the
boxes below.

```mermaid
flowchart LR
  visitor(["Anonymous visitor"])
  staff(["Studio owner or trainer"])
  operator(["Operator: deploy and settings"])

  subgraph browser["Browser"]
    spa["Front end: publishable key,<br/>session in localStorage"]
  end

  subgraph appServer["App server (TanStack Start)"]
    publicFns["Public booking functions:<br/>getBookingPage, getFreeSlots, createBooking"]
    teamFns["Team functions:<br/>inviteTrainer, list, accept, decline invitations"]
    adminClient["Secret-key client<br/>(client.server.ts), bypasses RLS"]
  end

  subgraph supabase["Supabase project (hosted)"]
    dataApi["Data API (PostgREST):<br/>RLS as anon or authenticated"]
    authSrv["Auth: sign-up, sign-in,<br/>invites, e-mail links"]
    db[("Postgres: public and private schemas")]
    direct["Direct and pooler connections<br/>(network restrictions, SSL)"]
  end

  subgraph thirdParties["B5: third parties"]
    turnstile["Cloudflare Turnstile Siteverify"]
    edge["Hosting edge: client IP header"]
    preview["Builder's preview hosts"]
    smtp["E-mail: built-in, Resend configured"]
  end

  subgraph local["Developer machine or CI"]
    seed["Seed and test setup:<br/>secret key, local stack only"]
    localStack[("Local Supabase stack")]
  end

  visitor --> spa
  staff --> spa
  spa -->|"B2: publishable key and user token"| dataApi
  spa -->|"B1: server function calls"| publicFns
  spa -->|"B1: server function calls with bearer"| teamFns
  spa -->|"B4: sign-up, sign-in"| authSrv
  spa -.->|"session by postMessage, preview only"| preview
  edge -->|"CF-Connecting-IP"| publicFns
  publicFns -->|"token check"| turnstile
  publicFns --> adminClient
  teamFns -->|"owner's own token, RLS"| dataApi
  teamFns --> adminClient
  adminClient -->|"secret key"| dataApi
  adminClient -->|"admin invite"| authSrv
  dataApi --> db
  authSrv --> db
  authSrv --> smtp
  operator -->|"B3: db push, settings"| direct
  direct --> db
  seed -->|"secret key"| localStack
```

| Boundary | What crosses it | What protects it |
| --- | --- | --- |
| **B1. Browser ↔ app server** | Calls to the server functions in [`booking.functions.ts`](../src/lib/booking.functions.ts) and [`team.functions.ts`](../src/lib/team.functions.ts), from the public booking page (`/book/<slug>`) and the staff pages | Each handler's own checks; the team functions also verify the user's token. The CSRF middleware protects signed-in browsers from cross-site requests, but a script sets `Origin` itself, so it is not access control ([calling a server function directly](AUDIT_REPORT.md#calling-a-server-function-directly)) |
| **B2. Browser ↔ Data API** | Reads and writes with the publishable key and, once signed in, the user's token | RLS policies, grants and triggers ([`supabase/migrations/`](../supabase/migrations/)) |
| **B3. Operator ↔ hosted project** | Direct and pooler database connections, migration deploys, platform and Auth settings | Database password, network restrictions, SSL enforcement; intended settings in [`supabase/config.jsonc`](../supabase/config.jsonc) and [`supabase/hosted/`](../supabase/hosted/) |
| **B4. Browser and app server ↔ Auth** | Sign-up, sign-in, password changes, invite and confirmation e-mails with their links | Password policy, Site URL and Redirect URLs, e-mail confirmation |
| **B5. App ↔ third parties** | Turnstile tokens, the client IP header from the hosting edge, the session posted to the builder's preview hosts, Auth e-mail | Siteverify on the server; `targetOrigin` on `postMessage`; the provider's own controls |

The secret-key paths, where tenant isolation depends on code rather than on RLS:

| Path | What it does with the secret key | What keeps it inside one studio or one user |
| --- | --- | --- |
| `getBookingPage`, `getFreeSlots` ([`booking.server.ts`](../src/lib/booking.server.ts)) | Read a studio by its slug, its services, members and free times | Every query filters on the slug's studio; only public fields are returned |
| `createBooking` | Writes a client record and an appointment | The service and the trainer must belong to the slug's studio; in the database, the composite foreign keys refuse another studio's service ([F-1](AUDIT_REPORT.md#f-1-an-appointment-can-point-at-another-studios-service-or-client)) and the `check_appointment_write` trigger another studio's trainer |
| `guardBooking` ([`booking-guard.server.ts`](../src/lib/booking-guard.server.ts)) | Counts booking attempts per visitor in `private.booking_attempts` | Keyed by client IP, not by studio |
| `inviteTrainer` | Sends the Auth invite e-mail only | The owner check and the invitation insert run under the owner's own token, so RLS applies |
| `listMyInvitations`, `acceptInvitation`, `declineInvitation` | Read, accept or delete an invitation | Filtered by the caller's confirmed e-mail, read from Auth by the caller's verified user ID; `accept_studio_invitation` is executable only by `service_role` |
| Seed ([`scripts/seed/`](../scripts/seed/)) and test setup | Create users and data | The seed refuses any `SUPABASE_URL` that is not local; the seed, the smoke check and the test setup refuse a local stack that another project started |

## 2. What can go wrong, and 3. what is done about it

### B1. Browser ↔ app server

| # | STRIDE | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- | --- |
| 1.1 | S | A caller forges or alters a user token to call the team functions as someone else | No finding | `requireSupabaseAuth` verifies the token's signature with `getClaims`; a token with a changed `sub` or `exp`, or `alg: none`, is rejected ([checks that held](AUDIT_REPORT.md#checks-that-held)). The check is the only layer behind `acceptInvitation`, `declineInvitation` and `listMyInvitations`, which act with the secret key on the user ID the middleware hands over; [`forged-token.test.ts`](../tests/isolation/forged-token.test.ts) forges each token against `acceptInvitation` and checks that no membership was written |
| 1.2 | E | Any signed-up user invites any e-mail address and binds it to their studio | [F-5](AUDIT_REPORT.md#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio), High, fixed; open items in [Before / After](../README.md#before--after) | Pending invitation the invitee accepts; [`f5-pending-invitation.test.ts`](../tests/isolation/f5-pending-invitation.test.ts) |
| 1.3 | T | A public booking is filed under an existing client's record, chosen by e-mail | [F-6](AUDIT_REPORT.md#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone), Medium, fixed; open items in [Before / After](../README.md#before--after) | Own client record per online booking; [`f6-booking-existing-client.test.ts`](../tests/isolation/f6-booking-existing-client.test.ts); the badge in the browser, [`public-booking.spec.ts`](../tests/e2e/public-booking.spec.ts) |
| 1.4 | T | Bookings sent at the same moment give one trainer overlapping appointments | [F-7](AUDIT_REPORT.md#f-7-concurrent-public-bookings-can-double-book-a-trainer), Low, fixed ([Before / After](../README.md#before--after)) | Exclusion constraint; [`f7-concurrent-double-booking.test.ts`](../tests/isolation/f7-concurrent-double-booking.test.ts) |
| 1.5 | D | One anonymous visitor fills a studio's whole online calendar | [F-8](AUDIT_REPORT.md#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar), High, mitigated; open items in [Before / After](../README.md#before--after) | Turnstile and 5 attempts per visitor per hour; [`f8-anonymous-booking-burst.test.ts`](../tests/isolation/f8-anonymous-booking-burst.test.ts), [`f8-booking-bot-check.test.ts`](../tests/isolation/f8-booking-bot-check.test.ts); the widget in the browser, [`public-booking.spec.ts`](../tests/e2e/public-booking.spec.ts) |
| 1.6 | R | A studio cannot tell who made an online booking, since anyone can book under any name and e-mail | [F-8](AUDIT_REPORT.md#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar), mitigated, and [F-6](AUDIT_REPORT.md#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone), fixed; for both, the e-mail is not confirmed before the booking takes the slot (open items in [Before / After](../README.md#before--after)) | Online bookings carry the "Booked online, e-mail not confirmed" badge; [`f6-booking-existing-client.test.ts`](../tests/isolation/f6-booking-existing-client.test.ts); the badge in the browser, [`public-booking.spec.ts`](../tests/e2e/public-booking.spec.ts) |
| 1.7 | I | The public booking functions return private fields, such as members' e-mails | No finding | Only the studio's name, address, time zone and hours, its services, and its members' user IDs and display names, never e-mails ([checks that held](AUDIT_REPORT.md#checks-that-held)); [`public-booking-scope.test.ts`](../tests/isolation/public-booking-scope.test.ts) asserts every field of studio A's page and that the reply holds no e-mail address |
| 1.8 | D | Requests in volume to the hosting in front of the server functions | Not reviewed | No platform limit was found; the builder's hosting is outside the review |
| 1.9 | T | A page the attacker controls frames the app and steers a signed-in user's clicks; an injected script runs with no Content-Security-Policy to limit it | [F-10](AUDIT_REPORT.md#f-10-the-app-sends-no-security-response-headers), Low, open. Still open: the app sets no CSP, `frame-ancestors`, `nosniff` or referrer policy; whether the builder's hosting adds them was not tested; the signed-in pages were not scanned | The passive ZAP scan of the production build in CI (`dast`) reports the missing headers on the public pages (`/auth`, the booking page); it keeps them at Info while the finding is open ([`af-plan.yaml`](../.github/zap/af-plan.yaml)) |

### B2. Browser ↔ Data API

| # | STRIDE | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- | --- |
| 2.1 | I | The anonymous role reads table rows | No finding | No policy targets `anon`; [`anon.test.ts`](../tests/isolation/anon.test.ts) |
| 2.2 | I | A trainer reads every member's e-mail and role in their own studio | [O-7](AUDIT_REPORT.md#observations), fixed, not yet applied to the hosted project; open item in [Before / After](../README.md#before--after) | [`o7-team-roster.test.ts`](../tests/isolation/o7-team-roster.test.ts) |
| 2.3 | T | A trainer edits more than an appointment's notes and status, or changes their own role | No finding | Trainer trigger, and the trainer's update and read policies on `appointments`; no update policy on `studio_members` ([checks that held](AUDIT_REPORT.md#checks-that-held), [builder's claims](AUDIT_REPORT.md#builders-claims)). [`trainer-own-studio-limits.test.ts`](../tests/isolation/trainer-own-studio-limits.test.ts) tries each field and the role as trainer A in studio A and reads the database afterwards |
| 2.4 | T | The signed-in role empties a table with `TRUNCATE`, which ignores RLS | [O-1](AUDIT_REPORT.md#observations), fixed; open item in [Before / After](../README.md#before--after) | [`o1_table_privileges.test.sql`](../supabase/tests/database/o1_table_privileges.test.sql) |
| 2.5 | E | Any signed-in user calls the `SECURITY DEFINER` helpers behind the policies through `/rpc` | [F-2](AUDIT_REPORT.md#f-2-security-definer-helpers-are-callable-through-the-data-api), Low, fixed ([Before / After](../README.md#before--after)) | Helpers in the unexposed `private` schema; [`f2-definer-helpers.test.ts`](../tests/isolation/f2-definer-helpers.test.ts) |
| 2.6 | E | A privileged function resolves a name to an object an attacker planted earlier in the search path | [O-2](AUDIT_REPORT.md#observations), fixed ([Before / After](../README.md#before--after)) | Empty `search_path`; [`o2_definer_search_path.test.sql`](../supabase/tests/database/o2_definer_search_path.test.sql) |
| 2.7 | E | A policy trusts data the user can edit in their own Auth record | No finding | No policy or function reads `user_metadata` or `app_metadata` ([checks that held](AUDIT_REPORT.md#checks-that-held)). [`no_auth_metadata_in_rules.test.sql`](../supabase/tests/database/no_auth_metadata_in_rules.test.sql) reads the catalog: the policies' expressions and the function bodies in `public` and `private` |
| 2.8 | E | A new table ships without RLS | No finding | The Security Advisor's security lints fail the `rls-gates` job in CI |
| 2.9 | D | Policies slow down as tables grow | Not reviewed | Database performance is outside the review |
| 2.10 | T | A trainer, another studio's owner or a visitor calls `merge_online_client` through `/rpc` to move a studio's appointments or delete a client record | No finding (the merge was added in the fix phase, [#75](https://github.com/brunoccalmeida/supabase-app-hardening/issues/75)) | `SECURITY INVOKER`, so the owner-only policies on `clients` and `appointments` decide; no `EXECUTE` for `anon`; [`online-client-merge.test.ts`](../tests/isolation/online-client-merge.test.ts). Not yet applied to the hosted project (open items with F-6 in [Before / After](../README.md#before--after)) |

### B3. Operator ↔ hosted project

| # | STRIDE | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- | --- |
| 3.1 | S | Someone guesses or reuses the database password from any network | [F-4](AUDIT_REPORT.md#f-4-the-database-accepts-connections-from-any-ip-address), High, fixed and applied to the hosted project; open items in [Before / After](../README.md#before--after) | Network restrictions with no address allowed; [`hosted-settings.test.ts`](../tests/config/hosted-settings.test.ts) checks the config file, the hosted probes are in the report |
| 3.2 | I | A direct connection without SSL exposes queries and data in transit | [F-3](AUDIT_REPORT.md#f-3-ssl-is-not-enforced-on-database-connections), Medium, fixed and applied to the hosted project; open item in [Before / After](../README.md#before--after) | SSL enforcement; [`hosted-settings.test.ts`](../tests/config/hosted-settings.test.ts) checks the config file, the hosted probes are in the report |
| 3.3 | I | A secret key committed to the repository or shipped in the front-end bundle | [O-3](AUDIT_REPORT.md#observations), fixed (the committed `.env` held only public values); open item in [Before / After](../README.md#before--after) | [`env-file.test.ts`](../tests/config/env-file.test.ts); gitleaks on every pull request; [`check.ts`](../scripts/bundle-secrets/check.ts) fails the `dast` CI job when the client assets of a production build hold a secret key (`sb_secret_…`) or a `service_role` JWT. The check sees only what the CI build's environment holds: a `VITE_` variable set only in the deploy environment is not there, so a secret given a `VITE_` name for the deploy stays green; run the same check on the deploy build ([#164](https://github.com/brunoccalmeida/supabase-app-hardening/issues/164)) |
| 3.4 | T | The hosted settings drift from the versioned config | No finding | CI checks only the files; the hosted state is read and probed by hand when settings are applied ([hosted project state](AUDIT_REPORT.md#hosted-project-state)) |
| 3.5 | R | Changes on the hosted project leave no record the studio can review | Not reviewed | Logging, monitoring and incident response are outside the review |

### B4. Browser and app server ↔ Auth

| # | STRIDE | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- | --- |
| 4.1 | S | An account is taken over by guessing a short password | [F-9](AUDIT_REPORT.md#f-9-the-password-policy-accepts-six-character-passwords), Medium, fixed and applied to the hosted project; open items, among them no leaked-password check and CAPTCHA only in the local stack, in [Before / After](../README.md#before--after) | At least 15 characters; [`f9-password-policy.test.ts`](../tests/isolation/f9-password-policy.test.ts); CAPTCHA on sign-up and sign-in, locally: [`f9-auth-captcha.test.ts`](../tests/isolation/f9-auth-captcha.test.ts) |
| 4.2 | S | An invite link sends the invitee's session to a foreign origin | [O-4](AUDIT_REPORT.md#observations), fixed; open items, among them the hosted Site URL and Redirect URLs ([#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87)), in [Before / After](../README.md#before--after) | Link built from `APP_URL`; [`o4-invite-link-origin.test.ts`](../tests/isolation/o4-invite-link-origin.test.ts) |
| 4.3 | S | Someone takes over the unconfirmed account an invite creates for a new address | [F-5](AUDIT_REPORT.md#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio), fixed; this is one of its open items in [Before / After](../README.md#before--after) | Recorded, not fixed |
| 4.4 | D | Owners cannot confirm a sign-up and invites fail, because Auth e-mail runs on the built-in service | [O-5](AUDIT_REPORT.md#observations), configured, not yet applied. Still open: the sender is a placeholder until the client verifies a domain ([#87](https://github.com/brunoccalmeida/supabase-app-hardening/issues/87)); see the note under [Before / After](../README.md#before--after) | [`hosted-settings.test.ts`](../tests/config/hosted-settings.test.ts) checks [`auth-config.json`](../supabase/hosted/auth-config.json) |
| 4.5 | S | A stolen password alone gives access, with no second factor | Not reviewed | MFA for the app's users is a product decision; the app has no screen for it |

### B5. App ↔ third parties

| # | STRIDE | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- | --- |
| 5.1 | S | A visitor sets the client IP header to get a fresh booking limit | [F-8](AUDIT_REPORT.md#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar), mitigated; whether a client can set `CF-Connecting-IP` is one of its open items in [Before / After](../README.md#before--after) | Not tested: the hosting platform is outside the review |
| 5.2 | D | Siteverify is down or slow, and bookings either stop or pass unchecked | No finding | Fails closed: an unreachable or failing Siteverify refuses the booking ([`booking-guard.server.test.ts`](../src/lib/booking-guard.server.test.ts)) |
| 5.3 | I | The session posted to the builder's preview hosts reaches a third party | No finding in the app's code | `postMessage` only on the preview hosts, to the builder's origins, and on the builder's development hosts also to `http://localhost:3000` ([checks that held](AUDIT_REPORT.md#checks-that-held)). [`previewAuthStorage.test.ts`](../src/integrations/supabase/previewAuthStorage.test.ts) runs the code on each preview, development and other host, framed by the builder's editor, a lookalike or a third party, and checks every `targetOrigin` it posts to. Whether a third party can serve a page on those origins was not tested |
| 5.4 | I | The builder's error reporting hooks receive runtime errors from the page | Not reviewed | [`lovable-error-reporting.ts`](../src/lib/lovable-error-reporting.ts) forwards errors to the builder's hooks when they exist; what reaches them was not analyzed |
| 5.5 | T | The Google Fonts stylesheet changes at its source and alters the pages | [O-8](AUDIT_REPORT.md#observations), accepted: no Subresource Integrity, since the stylesheet differs per browser | The ZAP scan in CI allows a missing integrity attribute only on the Google Fonts stylesheet |

### Tenant isolation

| # | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- |
| T.1 | A studio's owner, trainer or an anonymous visitor reads or changes another studio's rows through the Data API | No finding | RLS on all six tables; [`cross-studio.test.ts`](../tests/isolation/cross-studio.test.ts) and, inside the database, [`cross_studio_isolation.test.sql`](../supabase/tests/database/cross_studio_isolation.test.sql) |
| T.2 | An appointment in one studio points at another studio's service or client | [F-1](AUDIT_REPORT.md#f-1-an-appointment-can-point-at-another-studios-service-or-client), Low, fixed ([Before / After](../README.md#before--after)) | Composite foreign keys; [`f1-cross-studio-references.test.ts`](../tests/isolation/f1-cross-studio-references.test.ts) |
| T.3 | `createBooking`, which bypasses RLS, books another studio's trainer or service on a studio's page | No finding | The handler checks both against the slug's studio; behind it, the `check_appointment_write` trigger refuses another studio's trainer and the F-1 foreign key another studio's service ([checks that held](AUDIT_REPORT.md#checks-that-held)). [`public-booking-scope.test.ts`](../tests/isolation/public-booking-scope.test.ts) books studio B's trainer, then its service, on studio A's page, and checks that the handler refused and that no appointment or client was written |
| T.4 | An invitation function, which bypasses RLS, accepts or declines another person's invitation | [F-5](AUDIT_REPORT.md#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio), fixed; open items in [Before / After](../README.md#before--after) | Matched on the caller's confirmed e-mail; [`f5-pending-invitation.test.ts`](../tests/isolation/f5-pending-invitation.test.ts) ("someone who is not the invitee") |
| T.5 | The seed or a test, which hold the secret key, write to the hosted project or to another project's local stack | No finding | The seed refuses a non-local URL ([`env.ts`](../scripts/seed/env.ts)); the seed, the smoke check and the test setup refuse a stack another project started ([`stack-owner.ts`](../scripts/seed/stack-owner.ts)) |

### Privacy

The app stores the clients' names, e-mails, phones and notes, which may hold health details, and
the members' e-mails. A short pass with the seven
[LINDDUN threat types](https://linddun.org/threat-types/), not a full privacy assessment:

| LINDDUN | Threat | Finding and status | Control and proof |
| --- | --- | --- | --- |
| Linking | A public booking with a known e-mail is joined to that client's record and history | [F-6](AUDIT_REPORT.md#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone), fixed; open items in [Before / After](../README.md#before--after) | [`f6-booking-existing-client.test.ts`](../tests/isolation/f6-booking-existing-client.test.ts) |
| Identifying | The public booking page names the studio's members and gives their user IDs | No finding: by design, each member's user ID and display name, never an e-mail | [`public-booking-scope.test.ts`](../tests/isolation/public-booking-scope.test.ts), as in row 1.7 |
| Non-repudiation | A record ties a person to a booking they want to deny | Not reviewed | Online bookings are unconfirmed (row 1.6) |
| Detecting | The invite form tells the inviter whether an address already has an account when the e-mail cannot be sent | [F-5](AUDIT_REPORT.md#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio), fixed; this is one of its open items in [Before / After](../README.md#before--after) | Recorded, not fixed |
| Data disclosure | A trainer reads a client's health notes, or the team's e-mails, beyond what their work needs | [F-6](AUDIT_REPORT.md#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone) and [O-7](AUDIT_REPORT.md#observations), fixed; O-7 is not yet applied to the hosted project (open items for both in [Before / After](../README.md#before--after)) | Rows 1.3 and 2.2 |
| Unawareness & unintervenability | A client cannot see, correct or delete their own record | Not reviewed | Product and legal question; outside the review |
| Non-compliance | Retention, consent and the legal basis for the data | Not reviewed | No legal review was done |

## 4. Did we do a good enough job

What this model does not cover:

- Everything in the README's [What this review does not cover](../README.md#what-this-review-does-not-cover)
  and the report's [Limitations](AUDIT_REPORT.md#limitations), among them a manual review of the
  front end, the dependencies, operations, and the builder's hosting platform.
- Threats specific to AI-generated apps: no authoritative source names such a category, and the
  findings already show what this builder produced.
- O-6 (the app's name matched an existing product) is not a security threat and has no row.
- Supabase Storage and Edge Functions: the app uses neither
  ([inventory](AUDIT_REPORT.md#inventory-of-the-exposed-schemas)).

Gaps the model shows: every control the review checked only by hand now has a test
([#125](https://github.com/brunoccalmeida/supabase-app-hardening/issues/125)) or a CI check (the
search of the front-end bundle for a secret key, row 3.3,
[#139](https://github.com/brunoccalmeida/supabase-app-hardening/issues/139)), except the hosted
settings (row 3.4), which CI cannot reach.

When to update it: the cheat sheet asks that a threat model be maintained alongside the system,
not done once. Here that means each new finding, each change to a finding's status or open
items (the places to update are listed in
[`.claude/rules/finding-status.md`](../.claude/rules/finding-status.md)), and each new boundary: a
new server function that uses the secret key, a new third party, Storage or Edge Functions, or the
deployment's own host. [`finding-caveats.test.ts`](../tests/config/finding-caveats.test.ts) fails
if a finding or observation the README names has no row here, or if a row names an open finding
without its caveat or the link to Before / After.
