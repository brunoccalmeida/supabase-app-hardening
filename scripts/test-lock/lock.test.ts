import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildManagedSettings, changedLockedPaths, lockedPathsNamedIn, toRulePath } from "./lock";
import { LOCKED_PATHS } from "./locked-paths";
import { expectedSettings } from "./paths";

const locked = [
  "tests/isolation/f1-cross-studio-references.test.ts",
  "supabase/tests/database/o1_table_privileges.test.sql",
];

describe("lockedPathsNamedIn", () => {
  it("finds a locked file named by its relative path", () => {
    expect(
      lockedPathsNamedIn(
        "sed -i 's/a/b/' tests/isolation/f1-cross-studio-references.test.ts",
        locked,
      ),
    ).toEqual(["tests/isolation/f1-cross-studio-references.test.ts"]);
  });

  it("finds a locked file named by its file name only, after a cd", () => {
    expect(
      lockedPathsNamedIn(
        "cd supabase/tests/database && echo x >> o1_table_privileges.test.sql",
        locked,
      ),
    ).toEqual(["supabase/tests/database/o1_table_privileges.test.sql"]);
  });

  it("finds a locked file named with Windows separators and another case", () => {
    expect(
      lockedPathsNamedIn(
        "Set-Content C:\\Projects\\repo\\Tests\\Isolation\\F1-Cross-Studio-References.test.ts x",
        locked,
      ),
    ).toEqual(["tests/isolation/f1-cross-studio-references.test.ts"]);
  });

  it("ignores a command that names no locked file", () => {
    expect(lockedPathsNamedIn("bun run test:isolation", locked)).toEqual([]);
  });
});

describe("toRulePath", () => {
  it("turns a Windows absolute path into the POSIX form permission rules match", () => {
    expect(toRulePath("C:\\Projects\\repo", "tests/a.test.ts")).toBe(
      "//c/Projects/repo/tests/a.test.ts",
    );
  });

  it("keeps a POSIX absolute path", () => {
    expect(toRulePath("/home/u/repo/", "tests/a.test.ts")).toBe("//home/u/repo/tests/a.test.ts");
  });
});

describe("buildManagedSettings", () => {
  const settings = buildManagedSettings("C:\\Projects\\repo", locked, "bun hook.ts");

  it("denies Edit on every locked file by absolute path", () => {
    expect(settings.permissions.deny).toEqual([
      "Edit(//c/Projects/repo/tests/isolation/f1-cross-studio-references.test.ts)",
      "Edit(//c/Projects/repo/supabase/tests/database/o1_table_privileges.test.sql)",
    ]);
  });

  it("runs the hook before Bash and PowerShell and blocks the call when the hook fails", () => {
    expect(settings.hooks.PreToolUse).toEqual([
      {
        matcher: "Bash|PowerShell",
        hooks: [{ type: "command", command: "bun hook.ts", onFailure: "block", timeout: 10 }],
      },
    ]);
  });
});

describe("changedLockedPaths", () => {
  it("lists only the changed files that are locked", () => {
    expect(changedLockedPaths(["README.md", ...locked], locked)).toEqual(locked);
  });

  it("lists a change to the lock itself, so a pull request cannot drop an entry unseen", () => {
    expect(changedLockedPaths(["README.md", "scripts/test-lock/locked-paths.ts"], locked)).toEqual([
      "scripts/test-lock/locked-paths.ts",
    ]);
  });
});

describe("expectedSettings", () => {
  it("runs the hook with the bunfig.toml beside it, never the one of the folder it runs in", () => {
    const command = JSON.parse(expectedSettings("C:\repo")).hooks.PreToolUse[0].hooks[0].command;
    expect(command).toBe(
      'bun --config="C:/Program Files/ClaudeCode/test-lock/supabase-app-hardening/bunfig.toml" ' +
        '"C:/Program Files/ClaudeCode/test-lock/supabase-app-hardening/hook.ts"',
    );
  });
});

describe("LOCKED_PATHS", () => {
  it.each(LOCKED_PATHS)("%s exists", (path) => {
    expect(existsSync(path)).toBe(true);
  });
});
