# Known issues

Defects in the application under test that this test suite found and that are still open.

**How they are tracked:** each entry has a test that asserts the **correct** behaviour, marked with the runner's expected-failure mechanism in its strict form, where an unexpected pass fails the run, and linked to its entry here. A non-strict marker would let the fix go unnoticed. While the defect exists, the test fails as expected and the run stays green. Once the defect is fixed, the test starts passing, the run fails, and that signals that the marker must be removed. The suite keeps documenting the defect and detects its fix, instead of hiding it behind a skipped test.

**Before marking a test:** confirm that it fails for the reason of the defect, not for another one. An expected failure accepts any failure, so a test broken for a different reason would pass unnoticed.

Entries are numbered in the order they were found and never renumbered. A fixed entry is deleted together with its marker, and the pull request that does it names the entry.

**Mechanism:** TypeScript tests use `knownIssue("KI-x", name, fn)` from [`tests/isolation/known-issue.ts`](../tests/isolation/known-issue.ts), which wraps Vitest's [`test.fails`](https://vitest.dev/api/test.md) and puts the ID in the test name. Run them with `bun run test:isolation` on a freshly seeded local stack (README, "Run locally"); expected failures are counted as `expected fail` in the summary.

## KI-7: a trainer reads every member's e-mail and role in their own studio

- **Where:** the RLS policy "Members see their team" on `public.studio_members` ([AUDIT_REPORT.md](AUDIT_REPORT.md#observations), O-7)
- **Expected:** a trainer reads only their own membership row; no trainer screen uses another member's e-mail or role, and Supabase asks for "the minimum privileges each role needs" ([hardening the Data API](https://supabase.com/docs/guides/api/hardening-data-api))
- **Actual:** trainer A's `select` on `studio_members` returns 2 rows, theirs and the owner's, `owner.a@example.com` with role `owner`
- **Impact:** a trainer learns the owner's and colleagues' e-mail addresses and roles in their own studio; nothing from another studio, nothing writable
- **Test:** [`o7-team-roster.test.ts`](../tests/isolation/o7-team-roster.test.ts); the fix is [#96](https://github.com/brunoccalmeida/supabase-app-hardening/issues/96)

Each new entry follows this shape:

```markdown
## KI-1: short description of the defect

- **Where:** the part of the application where it shows
- **Expected:** the correct behaviour, with its source (specification, documentation, consistency with a similar case)
- **Actual:** what happens, with the exact status, message or value
- **Impact:** who is affected and how
- **Test:** the test that asserts the correct behaviour, as a link
```
