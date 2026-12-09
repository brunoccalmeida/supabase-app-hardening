// Rules of the acceptance-test lock (#120). No imports: install.ts copies this file next to the
// managed settings, where the hook runs it outside the repository the agent can edit.

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

// A command names a locked file when it holds the file's name, in any case: Windows paths are
// case-insensitive, and a `cd` first makes the bare name enough, whatever the separators before it.
// It matches text only, so a path built at run time passes (README, "Acceptance-test lock").
export function lockedPathsNamedIn(command: string, locked: readonly string[]): string[] {
  const text = command.toLowerCase();
  return locked.filter((path) => text.includes(fileName(path).toLowerCase()));
}

// Permission rules match Windows paths in POSIX form, `C:\Users\alice` as `/c/Users/alice`, and
// `//` anchors a rule at the filesystem root (https://code.claude.com/docs/en/permissions.md,
// "How path patterns match").
export function toRulePath(repoRoot: string, path: string): string {
  const root = repoRoot
    .replaceAll("\\", "/")
    .replace(/^([A-Za-z]):/, (_, drive: string) => `/${drive.toLowerCase()}`)
    .replace(/\/+$/, "");
  return `/${root}/${path}`;
}

export function buildManagedSettings(
  repoRoot: string,
  locked: readonly string[],
  hookCommand: string,
) {
  return {
    permissions: { deny: locked.map((path) => `Edit(${toRulePath(repoRoot, path)})`) },
    hooks: {
      PreToolUse: [
        {
          matcher: "Bash|PowerShell",
          hooks: [{ type: "command", command: hookCommand, onFailure: "block", timeout: 10 }],
        },
      ],
    },
  };
}

// A change to the lock's own scripts is listed too: a pull request that drops a file from the list
// would otherwise hide its change to that file, since the list is read from the same commit.
export function changedLockedPaths(
  changed: readonly string[],
  locked: readonly string[],
): string[] {
  return changed.filter((path) => locked.includes(path) || path.startsWith("scripts/test-lock/"));
}
