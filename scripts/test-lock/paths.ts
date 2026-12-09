// Where install.ts puts the lock, and what it writes there; shared with check-installed.ts.
import { join } from "node:path";
import { buildManagedSettings } from "./lock";
import { LOCKED_PATHS } from "./locked-paths";

// Managed settings on Windows, and the drop-in directory beside them
// (https://code.claude.com/docs/en/managed-settings.md, "Deploy a managed settings file").
const MANAGED_DIR = "C:\\Program Files\\ClaudeCode";
export const SETTINGS_FILE = join(
  MANAGED_DIR,
  "managed-settings.d",
  "supabase-app-hardening-test-lock.json",
);
export const HOOK_DIR = join(MANAGED_DIR, "test-lock", "supabase-app-hardening");

export function expectedSettings(repoRoot: string): string {
  const hookCommand = `bun "${join(HOOK_DIR, "hook.ts").replaceAll("\\", "/")}"`;
  return JSON.stringify(buildManagedSettings(repoRoot, LOCKED_PATHS, hookCommand), null, 2) + "\n";
}

export const expectedLockedList = () => JSON.stringify(LOCKED_PATHS, null, 2) + "\n";
