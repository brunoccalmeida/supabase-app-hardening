# Known issues

Defects in the application under test that this test suite found and that are still open.

**How they are tracked:** each entry has a test that asserts the **correct** behaviour, marked with the runner's expected-failure mechanism in its strict form, where an unexpected pass fails the run, and linked to its entry here. A non-strict marker would let the fix go unnoticed. While the defect exists, the test fails as expected and the run stays green. Once the defect is fixed, the test starts passing, the run fails, and that signals that the marker must be removed. The suite keeps documenting the defect and detects its fix, instead of hiding it behind a skipped test.

**Before marking a test:** confirm that it fails for the reason of the defect, not for another one. An expected failure accepts any failure, so a test broken for a different reason would pass unnoticed.

Entries are numbered in the order they were found and never renumbered. A fixed entry is deleted together with its marker, and the pull request that does it names the entry.

**Mechanism:** TypeScript tests use `knownIssue("KI-x", name, fn)` from [`tests/isolation/known-issue.ts`](../tests/isolation/known-issue.ts), which wraps Vitest's [`test.fails`](https://vitest.dev/api/test.md) and puts the ID in the test name. Run them with `bun run test:isolation` on a freshly seeded local stack (README, "Run locally"); expected failures are counted as `expected fail` in the summary.

## KI-1: an appointment can reference another studio's service or client

- **Where:** `public.appointments`, policies `Owners manage appointments` and `Trainers book own appointments` ([F-1](AUDIT_REPORT.md#f-1-an-appointment-can-point-at-another-studios-service-or-client)).
- **Expected:** an appointment in studio A can only use studio A's services and clients, as the builder's own rule says each studio sees only its own data, with every table carrying `studio_id`.
- **Actual:** owner A's insert of an appointment in studio A with studio B's `service_id`, or with studio B's `client_id`, answers `201`, and the row is in the database.
- **Impact:** studio B can no longer delete that service (`ON DELETE RESTRICT`) and cannot see the appointment that blocks it.
- **Test:** [`tests/isolation/f1-cross-studio-references.test.ts`](../tests/isolation/f1-cross-studio-references.test.ts), both tests.

## KI-2: the RLS helper functions are callable through the Data API

- **Where:** `public.is_studio_owner`, `public.is_studio_member`, `public.trainer_has_client`, `SECURITY DEFINER` in an exposed schema ([F-2](AUDIT_REPORT.md#f-2-security-definer-helpers-are-callable-through-the-data-api)).
- **Expected:** not callable through `/rest/v1/rpc`. Supabase: "Never create one in a schema listed under 'Exposed schemas'" ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)).
- **Actual:** a signed-in user's `rpc` call to each of the three answers `200` with `false` and no error.
- **Impact:** none today, since they only answer about the caller; any later change to them runs with elevated privileges for every signed-in user.
- **Test:** [`tests/isolation/f2-definer-helpers.test.ts`](../tests/isolation/f2-definer-helpers.test.ts), one test per function.

## KI-3: an invite binds any e-mail address to the inviter's studio

- **Where:** server function `inviteTrainer`, `src/lib/team.functions.ts` ([F-5](AUDIT_REPORT.md#f-5-any-signed-up-user-can-lock-any-e-mail-address-into-their-studio)).
- **Expected:** an invited address is not a member of the inviter's studio until the person who owns it accepts, as the invite form presents it ("invite") and as the report's fix direction asks.
- **Actual:** owner A's `inviteTrainer` call for a new address answers `{"ok":true}`, and the database holds a `studio_members` row binding that address to studio A as `trainer`, before anyone opens the e-mail.
- **Impact:** the address is locked into the inviter's studio; its owner cannot leave, create a studio, or be invited by another one.
- **Depends on our local Auth settings:** the local stack delivers the invite to Mailpit for any address; on the hosted project the built-in e-mail service refuses addresses outside the project's team, so the invite fails there until custom SMTP is configured ([O-5](AUDIT_REPORT.md#observations)).
- **Test:** [`tests/isolation/f5-invite-binds-any-email.test.ts`](../tests/isolation/f5-invite-binds-any-email.test.ts).

## KI-4: a public booking is filed under an existing client by e-mail alone

- **Where:** server function `createBooking`, `src/lib/booking.functions.ts` ([F-6](AUDIT_REPORT.md#f-6-a-public-booking-is-filed-under-an-existing-client-by-e-mail-alone)).
- **Expected:** an anonymous booking does not write into an existing client's record, since nothing proves the visitor owns the address.
- **Actual:** an anonymous booking with `CASEY.A@example.com`, name "Not Casey", creates an active appointment whose `client_id` is Casey Client's.
- **Impact:** appointments appear under a real client's name and contact details, booked by someone else, with nothing kept about who booked.
- **Test:** [`tests/isolation/f6-booking-existing-client.test.ts`](../tests/isolation/f6-booking-existing-client.test.ts).

## KI-5: concurrent public bookings double-book a trainer

- **Where:** `createBooking` and `freeSlots`, `src/lib/booking.server.ts`, with no database constraint against overlapping appointments ([F-7](AUDIT_REPORT.md#f-7-concurrent-public-bookings-can-double-book-a-trainer)).
- **Expected:** of several bookings sent at the same moment for one free slot, exactly one becomes an active appointment.
- **Actual:** 10 parallel bookings for one slot of trainer A left 6, 10 and 10 active appointments at that time in three runs.
- **Impact:** overlapping appointments for one trainer; the studio has to cancel all but one.
- **Test:** [`tests/isolation/f7-concurrent-double-booking.test.ts`](../tests/isolation/f7-concurrent-double-booking.test.ts). It relies on the race being won at least twice in 10 requests; a run where it is not would pass and fail the suite, so an unexpected pass is re-run before it is read as a fix.

## KI-6: one anonymous visitor can book every free slot

- **Where:** server functions `getFreeSlots` and `createBooking`, `src/lib/booking.functions.ts` ([F-8](AUDIT_REPORT.md#f-8-one-anonymous-visitor-can-fill-a-studios-whole-online-calendar)).
- **Expected:** a burst of anonymous bookings from one visitor is limited before it fills a trainer's day, as the report's fix direction asks (confirmation, caps, rate limit).
- **Actual:** booking each of the 30 free slots of trainer A's day, one request at a time with a new e-mail each, took all 30 in under a second.
- **Impact:** one visitor can fill a studio's whole online calendar (the report filled the 60-day window in about a minute), and every fake booking looks like a real one.
- **Test:** [`tests/isolation/f8-anonymous-booking-burst.test.ts`](../tests/isolation/f8-anonymous-booking-burst.test.ts).

Each new entry follows this shape:

```markdown
## KI-1: short description of the defect

- **Where:** the part of the application where it shows
- **Expected:** the correct behaviour, with its source (specification, documentation, consistency with a similar case)
- **Actual:** what happens, with the exact status, message or value
- **Impact:** who is affected and how
- **Test:** the test that asserts the correct behaviour, as a link
```
