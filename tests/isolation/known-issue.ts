import { test, type TestFunction } from "vitest";

// A test that asserts the correct behaviour of an open defect listed in docs/KNOWN_ISSUES.md.
// `test.fails` is strict: "If it does, the test will pass, otherwise it will fail"
// (https://vitest.dev/api/test.md), so fixing the defect fails the run until the marker
// and its entry are removed.
export function knownIssue(id: `KI-${number}`, name: string, fn: TestFunction): void {
  test.fails(`${name} [${id}]`, fn);
}
