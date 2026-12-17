// Acceptance tests the building agent may not edit (#120, option B): the tests of findings and
// threat-model rows already fixed, plus the strict expected-failure marker they rely on. A new
// finding's test joins this list in the pull request that fixes the finding. Changing the list
// changes nothing until the owner reinstalls the lock (AGENTS.md, "Trava dos testes").
export const LOCKED_PATHS: readonly string[] = [
  "supabase/tests/database/cross_studio_isolation.test.sql",
  "supabase/tests/database/no_auth_metadata_in_rules.test.sql",
  "supabase/tests/database/o1_table_privileges.test.sql",
  "supabase/tests/database/o2_definer_search_path.test.sql",
  "tests/e2e/f10-security-headers.spec.ts",
  "tests/isolation/anon.test.ts",
  "tests/isolation/cross-studio.test.ts",
  "tests/isolation/f1-cross-studio-references.test.ts",
  "tests/isolation/f2-definer-helpers.test.ts",
  "tests/isolation/f5-pending-invitation.test.ts",
  "tests/isolation/f6-booking-existing-client.test.ts",
  "tests/isolation/f7-concurrent-double-booking.test.ts",
  "tests/isolation/f8-anonymous-booking-burst.test.ts",
  "tests/isolation/f8-booking-bot-check.test.ts",
  "tests/isolation/f9-auth-captcha.test.ts",
  "tests/isolation/f9-password-policy.test.ts",
  "tests/isolation/forged-token.test.ts",
  "tests/isolation/known-issue.ts",
  "tests/isolation/o4-invite-link-origin.test.ts",
  "tests/isolation/o7-team-roster.test.ts",
  "tests/isolation/online-client-merge.test.ts",
  "tests/isolation/public-booking-scope.test.ts",
  "tests/isolation/trainer-own-studio-limits.test.ts",
];
